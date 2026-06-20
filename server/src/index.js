// ccusage 中継サーバー
// 役割: ローカルの ccusage CLI を子プロセスで実行し、その JSON を HTTP で返すだけ。
// 集計・コスト計算は ccusage に丸投げ(再実装しない)。
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { execa } from 'execa';
import { timingSafeEqual } from 'node:crypto';
import { networkInterfaces } from 'node:os';

const PORT = Number(process.env.PORT ?? 4000);
const API_TOKEN = (process.env.API_TOKEN ?? '').trim();
const ENABLE_CORS = process.env.ENABLE_CORS === 'true';

// 事故防止フェイルセーフ:
//   API_TOKEN 未設定 → 127.0.0.1(同一PCのみ)。無認証のまま LAN へ公開しない。
//   API_TOKEN 設定済 → 0.0.0.0(同一WiFiの他端末=スマホから見える)。
const HOSTNAME = API_TOKEN ? '0.0.0.0' : '127.0.0.1';

// ccusage が対応するソース / 期間(MVP の範囲)
const VALID_SOURCES = new Set(['claude', 'codex', 'opencode']);
const VALID_PERIODS = new Set(['daily', 'weekly', 'monthly', 'session', 'blocks']);
const DATE_RE = /^\d{8}$/; // YYYYMMDD のみ許可(引数インジェクション/誤入力対策)

// 同一クエリの連打を吸収する軽いキャッシュ(ccusage は毎回フルスキャンで重め)。
const CACHE_TTL_MS = 60_000;
const cache = new Map(); // key -> { at, payload }

const app = new Hono();

// リクエスト/レスポンスを1行ログ(起動中の挙動確認用)。
app.use('*', logger());

// Web 開発(別オリジンのブラウザ)から叩くときだけ CORS を許可。既定は無効。
// スマホ実機(Expo Go)は同一オリジン扱いで不要。
if (ENABLE_CORS) app.use('*', cors());

// タイミング安全なトークン比較。長さが違っても一定の比較コストを払い、true は返さない。
function tokenMatches(provided) {
  const a = Buffer.from(provided);
  const b = Buffer.from(API_TOKEN);
  if (a.length !== b.length) {
    timingSafeEqual(b, b); // 早期 return での長さリークを避けるためのダミー比較
    return false;
  }
  return timingSafeEqual(a, b);
}

// 認証: /health 以外は Bearer トークン必須。API_TOKEN 未設定なら素通し(localhost のみ bind 済み)。
app.use('*', async (c, next) => {
  if (c.req.path === '/health') return next();
  if (!API_TOKEN) return next();
  const auth = c.req.header('Authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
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

// GET /api/usage?source=claude&period=daily[&since=YYYYMMDD&until=YYYYMMDD]
app.get('/api/usage', async (c) => {
  const source = c.req.query('source') ?? 'claude';
  const period = c.req.query('period') ?? 'daily';
  if (!VALID_SOURCES.has(source)) return c.json({ error: `invalid source: ${source}` }, 400);
  if (!VALID_PERIODS.has(period)) return c.json({ error: `invalid period: ${period}` }, 400);

  const since = c.req.query('since');
  const until = c.req.query('until');
  if (since !== undefined && !DATE_RE.test(since)) return c.json({ error: 'since must be YYYYMMDD' }, 400);
  if (until !== undefined && !DATE_RE.test(until)) return c.json({ error: 'until must be YYYYMMDD' }, 400);

  const cacheKey = JSON.stringify({ source, period, since, until });
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
    return c.json({ ...hit.payload, cached: true });
  }

  // claude は実績のある `ccusage daily` 形式、それ以外はマルチソース形式 `ccusage codex daily`
  const args = source === 'claude' ? [period, '--json'] : [source, period, '--json'];
  if (since) args.push('--since', since);
  if (until) args.push('--until', until);

  // preferLocal: node_modules/.bin の ccusage を解決(Windows の .cmd も吸収)。毎回 npx しないので速い。
  let stdout;
  try {
    const res = await execa('ccusage', args, { preferLocal: true, timeout: 60_000 });
    stdout = res.stdout;
  } catch (err) {
    const detail = String(err?.shortMessage ?? err?.message ?? err);
    return c.json({ error: 'ccusage failed', detail }, statusForExecError(err));
  }

  // 出力はあるが JSON にならない → 502 Bad Gateway(上流の応答が壊れている)。
  let data;
  try {
    data = JSON.parse(extractJson(stdout));
  } catch (err) {
    const detail = String(err?.message ?? err);
    return c.json({ error: 'ccusage output was not valid JSON', detail }, 502);
  }

  const payload = { source, period, fetchedAt: new Date().toISOString(), data };
  cache.set(cacheKey, { at: Date.now(), payload });
  return c.json(payload);
});

// 起動時に LAN URL を表示(スマホから叩くべきURLが一目で分かるように)。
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
    for (const ip of lanAddresses()) {
      console.log(`  LAN : http://${ip}:${info.port}  ← スマホからはこのURL`);
    }
  }
  if (ENABLE_CORS) console.log('  CORS: 有効(Web開発モード)');
});
