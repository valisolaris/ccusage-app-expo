// ccusage 中継サーバー
// 役割: ローカルの ccusage CLI を子プロセスで実行し、その JSON を HTTP で返すだけ。
// 集計・コスト計算は ccusage に丸投げ(再実装しない)。
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { execa } from 'execa';
import { timingSafeEqual, createHash } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const PORT = Number(process.env.PORT ?? 4000);
const API_TOKEN = (process.env.API_TOKEN ?? '').trim();
const ENABLE_CORS = process.env.ENABLE_CORS === 'true';

// 起動ディレクトリに依存せず必ず server/ 直下の node_modules/.bin/ccusage を解決するため、
// このファイル位置から server ルート(= src の親)を求めて execa の cwd に固定する。
const SERVER_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// 事故防止フェイルセーフ:
//   API_TOKEN 未設定 → 127.0.0.1(同一PCのみ)。無認証のまま LAN へ公開しない。
//   API_TOKEN 設定済 → 0.0.0.0(同一WiFiの他端末=スマホから見える)。
const HOSTNAME = API_TOKEN ? '0.0.0.0' : '127.0.0.1';

// ccusage が対応するソース / 期間(MVP の範囲)
const VALID_SOURCES = new Set(['claude', 'codex', 'opencode']);
const VALID_PERIODS = new Set(['daily', 'weekly', 'monthly', 'session', 'blocks']);
// codex は週次/blocks を持たない(ccusage codex は daily/monthly/session のみ)。
// アプリ側でも出し分けるが、直叩き対策の保険として中継でも弾く。
const CODEX_PERIODS = new Set(['daily', 'monthly', 'session']);
const DATE_RE = /^\d{8}$/; // YYYYMMDD のみ許可(引数インジェクション/誤入力対策)

// 同一クエリの連打を吸収する軽いキャッシュ(ccusage は毎回フルスキャンで重め)。
// 無制限に溜めないよう期限切れ掃除＋件数上限を設ける。
const CACHE_TTL_MS = 60_000;
const CACHE_MAX = 64;
const cache = new Map();    // key -> { at, payload }(挿入順=古い順)
const inflight = new Map(); // key -> Promise<payload>(進行中の ccusage 実行を合流)

const app = new Hono();

// リクエスト/レスポンスを1行ログ(起動中の挙動確認用)。
app.use('*', logger());

// Web 開発(別オリジンのブラウザ)から叩くときだけ CORS を許可。既定は無効。
// スマホ実機(Expo Go)は同一オリジン扱いで不要。
if (ENABLE_CORS) app.use('*', cors());

// タイミング安全なトークン比較。両者を固定長(32B)の SHA-256 ダイジェストにしてから
// timingSafeEqual することで、長さの違いによる早期 return リークも無くす。
function tokenMatches(provided) {
  const a = createHash('sha256').update(provided).digest();
  const b = createHash('sha256').update(API_TOKEN).digest();
  return timingSafeEqual(a, b);
}

// 認証: /health 以外は Bearer トークン必須。API_TOKEN 未設定なら素通し(localhost のみ bind 済み)。
// スキーム名 "Bearer" は RFC7235 上 case-insensitive。
app.use('*', async (c, next) => {
  if (c.req.path === '/health') return next();
  if (!API_TOKEN) return next();
  const auth = c.req.header('Authorization') ?? '';
  const m = /^Bearer\s+(.+)$/i.exec(auth);
  const token = m ? m[1].trim() : '';
  if (!token || !tokenMatches(token)) return c.json({ error: 'unauthorized' }, 401);
  return next();
});

app.get('/health', (c) =>
  c.json({ ok: true, name: 'ccusage-relay', time: new Date().toISOString() }),
);

// ccusage は --json でも先頭にバナーを出すことがあるため、最初の [ か { 以降だけを取り出す
function extractJson(text) {
  const arr = text.indexOf('[');
  const obj = text.indexOf('{');
  let start;
  if (arr === -1) start = obj;
  else if (obj === -1) start = arr;
  else start = Math.min(arr, obj);
  if (start === -1) throw new Error('ccusage の出力に JSON が見つかりません');
  return text.slice(start);
}

// 子プロセスの失敗種別を HTTP ステータスへ写像(原因が分かるように分離)。
function statusForExecError(err) {
  if (err?.timedOut) return 504;                         // タイムアウト → Gateway Timeout
  const code = err?.code ?? err?.cause?.code;
  if (code === 'ENOENT') return 503;                     // ccusage が見つからない → Service Unavailable
  return 500;
}

// キャッシュ取得(期限切れは破棄)。
function getCached(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at < CACHE_TTL_MS) return hit.payload;
  cache.delete(key); // 期限切れは掃除
  return null;
}

// キャッシュ保存(期限切れ掃除＋上限超過時に古いものから捨てる)。
function setCached(key, payload) {
  cache.set(key, { at: Date.now(), payload });
  if (cache.size > CACHE_MAX) {
    const now = Date.now();
    for (const [k, v] of cache) if (now - v.at >= CACHE_TTL_MS) cache.delete(k);
    while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value); // Map は挿入順=古い順
  }
}

// 実際に ccusage を1回叩いて payload を作る。JSON parse 失敗は isParseError タグ付きで投げる。
async function runUsage(source, period, since, until) {
  // ccusage@20 はソース別サブコマンド方式(`ccusage claude/codex <period>`)。
  // 無印 `ccusage <period>` は検出した全 CLI を横断集計するため、claude も必ず source を明示する
  // (さもないと CODEX 等が claude タブに混入してデグレする)。
  const args = [source, period, '--json'];
  if (since) args.push('--since', since);
  if (until) args.push('--until', until);
  // preferLocal + cwd=SERVER_ROOT: 起動場所に依らず server/node_modules/.bin の ccusage(.cmd) を使う。
  const { stdout } = await execa('ccusage', args, { preferLocal: true, cwd: SERVER_ROOT, timeout: 60_000 });
  let data;
  try {
    data = JSON.parse(extractJson(stdout));
  } catch (e) {
    const err = new Error(String(e?.message ?? e));
    err.isParseError = true;
    throw err;
  }
  return { source, period, fetchedAt: new Date().toISOString(), data };
}

// GET /api/usage?source=claude&period=daily[&since=YYYYMMDD&until=YYYYMMDD]
app.get('/api/usage', async (c) => {
  const source = c.req.query('source') ?? 'claude';
  const period = c.req.query('period') ?? 'daily';
  if (!VALID_SOURCES.has(source)) return c.json({ error: `invalid source: ${source}` }, 400);
  if (!VALID_PERIODS.has(period)) return c.json({ error: `invalid period: ${period}` }, 400);
  if (source === 'codex' && !CODEX_PERIODS.has(period)) {
    return c.json({ error: `codex does not support period: ${period}` }, 400);
  }

  const since = c.req.query('since');
  const until = c.req.query('until');
  if (since !== undefined && !DATE_RE.test(since)) return c.json({ error: 'since must be YYYYMMDD' }, 400);
  if (until !== undefined && !DATE_RE.test(until)) return c.json({ error: 'until must be YYYYMMDD' }, 400);

  const cacheKey = JSON.stringify({ source, period, since, until });

  const cached = getCached(cacheKey);
  if (cached) return c.json({ ...cached, cached: true });

  try {
    // 同一キーの実行が進行中ならそれに合流(ccusage の多重起動を防ぐ)。
    let promise = inflight.get(cacheKey);
    if (!promise) {
      promise = runUsage(source, period, since, until);
      inflight.set(cacheKey, promise);
      promise.then(
        (payload) => setCached(cacheKey, payload),
        () => {}, // 失敗はキャッシュしない(下の await で各リクエストが受け取る)
      ).finally(() => inflight.delete(cacheKey));
    }
    return c.json(await promise);
  } catch (err) {
    if (err?.isParseError) {
      // 出力はあるが JSON にならない → 502 Bad Gateway(上流の応答が壊れている)。
      return c.json({ error: 'ccusage output was not valid JSON', detail: err.message }, 502);
    }
    const detail = String(err?.shortMessage ?? err?.message ?? err);
    return c.json({ error: 'ccusage failed', detail }, statusForExecError(err));
  }
});

// Tailscale が既定で使う CGNAT 帯(100.64.0.0/10)の IPv4 か。外出先用URLを LAN と分けて案内するための表示判定。
// 注: 同帯は本来 CGNAT 用で Tailscale 専用ではない(別VPN/ISP由来も該当し得る)が、起動ログの振り分け表示のみで実害はない。
function isTailscaleIPv4(ip) {
  const m = /^(\d+)\.(\d+)\./.exec(ip);
  if (!m) return false;
  return Number(m[1]) === 100 && Number(m[2]) >= 64 && Number(m[2]) <= 127;
}

// 起動時に案内する非internalな IPv4 を集める(スマホから叩くべきURLが一目で分かるように)。
function lanAddresses() {
  const out = [];
  const nets = networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] ?? []) {
      if (net.family === 'IPv4' && !net.internal) out.push(net.address);
    }
  }
  return out;
}

serve({ fetch: app.fetch, port: PORT, hostname: HOSTNAME }, (info) => {
  console.log(`ccusage-relay listening on http://${HOSTNAME}:${info.port}`);
  console.log('  health: GET /health');
  console.log('  usage : GET /api/usage?source=claude&period=daily');
  if (!API_TOKEN) {
    console.log('NOTE: API_TOKEN 未設定 → 127.0.0.1(同一PCのみ)で待受。');
    console.log('      スマホから見るには .env に API_TOKEN を設定してください(0.0.0.0 で公開)。');
  } else {
    const addrs = lanAddresses();
    const lan = addrs.filter((ip) => !isTailscaleIPv4(ip));
    const tailscale = addrs.filter(isTailscaleIPv4);
    for (const ip of lan) {
      console.log(`  LAN       : http://${ip}:${info.port}  ← 同一WiFiのスマホから`);
    }
    for (const ip of tailscale) {
      console.log(`  Tailscale : http://${ip}:${info.port}  ← 外出先(別ネットワーク)から`);
    }
  }
  if (ENABLE_CORS) console.log('  CORS: 有効(Web開発モード)');
});
