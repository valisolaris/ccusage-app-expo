// ccusage 中継サーバー
// 役割: ローカルの ccusage CLI を子プロセスで実行し、その JSON を HTTP で返すだけ。
// 集計・コスト計算は ccusage に丸投げ(再実装しない)。
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { execa } from 'execa';

const PORT = Number(process.env.PORT ?? 4000);
const API_TOKEN = process.env.API_TOKEN ?? '';

// ccusage が対応するソース / 期間(MVP の範囲)
const VALID_SOURCES = new Set(['claude', 'codex', 'opencode']);
const VALID_PERIODS = new Set(['daily', 'weekly', 'monthly', 'session', 'blocks']);

const app = new Hono();

// スマホアプリ(別オリジン)から叩けるように CORS を許可
app.use('*', cors());

// 認証: /health 以外は Bearer トークン必須。API_TOKEN 未設定なら警告のうえ素通し(LAN開発用)。
app.use('*', async (c, next) => {
  if (c.req.path === '/health') return next();
  if (!API_TOKEN) return next();
  const auth = c.req.header('Authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (token !== API_TOKEN) return c.json({ error: 'unauthorized' }, 401);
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

// GET /api/usage?source=claude&period=daily[&since=YYYYMMDD&until=YYYYMMDD]
app.get('/api/usage', async (c) => {
  const source = c.req.query('source') ?? 'claude';
  const period = c.req.query('period') ?? 'daily';
  if (!VALID_SOURCES.has(source)) return c.json({ error: `invalid source: ${source}` }, 400);
  if (!VALID_PERIODS.has(period)) return c.json({ error: `invalid period: ${period}` }, 400);

  // claude は実績のある `ccusage daily` 形式、それ以外はマルチソース形式 `ccusage codex daily`
  const args = source === 'claude' ? [period, '--json'] : [source, period, '--json'];
  const since = c.req.query('since');
  const until = c.req.query('until');
  if (since) args.push('--since', since);
  if (until) args.push('--until', until);

  try {
    // preferLocal: node_modules/.bin の ccusage を解決(Windows の .cmd も吸収)。毎回 npx しないので速い。
    const { stdout } = await execa('ccusage', args, { preferLocal: true, timeout: 60_000 });
    const data = JSON.parse(extractJson(stdout));
    return c.json({ source, period, fetchedAt: new Date().toISOString(), data });
  } catch (err) {
    const detail = String(err?.shortMessage ?? err?.message ?? err);
    return c.json({ error: 'ccusage failed', detail }, 500);
  }
});

serve({ fetch: app.fetch, port: PORT, hostname: '0.0.0.0' }, (info) => {
  console.log(`ccusage-relay listening on http://0.0.0.0:${info.port}`);
  console.log('  health: GET /health');
  console.log('  usage : GET /api/usage?source=claude&period=daily');
  if (!API_TOKEN) {
    console.log('WARNING: API_TOKEN 未設定。LAN内に無認証で公開中。.env に API_TOKEN を設定してください。');
  }
});
