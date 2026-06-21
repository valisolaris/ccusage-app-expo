import type { Period, Source, UsageResponse } from './types';

const TIMEOUT_MS = 15_000;

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

interface FetchUsageArgs {
  baseUrl: string;
  token: string;
  source: Source;
  period: Period;
  signal?: AbortSignal;
}

export async function fetchUsage(args: FetchUsageArgs): Promise<UsageResponse> {
  const base = args.baseUrl.trim().replace(/\/+$/, '');
  if (!base) throw new ApiError(0, 'サーバー URL が未設定です');

  const url =
    `${base}/api/usage?source=${encodeURIComponent(args.source)}` +
    `&period=${encodeURIComponent(args.period)}`;

  // 内部タイムアウト + 呼び出し側(react-query)の signal の両方で中断できるようにする。
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, TIMEOUT_MS);
  const onAbort = () => ctrl.abort();
  if (args.signal) {
    if (args.signal.aborted) ctrl.abort();
    else args.signal.addEventListener('abort', onAbort);
  }

  let res: Response;
  try {
    res = await fetch(url, {
      headers: args.token ? { Authorization: `Bearer ${args.token}` } : {},
      signal: ctrl.signal,
    });
  } catch (e) {
    const err = e as { name?: string; message?: string };
    if (err?.name === 'AbortError') {
      // 内部タイムアウトと、呼び出し側(画面アンマウント等)からのキャンセルを区別する。
      if (timedOut) throw new ApiError(0, '接続がタイムアウトしました(URL とサーバー起動を確認)');
      throw new ApiError(0, 'リクエストが中断されました');
    }
    throw new ApiError(0, `サーバーに接続できません: ${err?.message ?? String(e)}`);
  } finally {
    clearTimeout(timer);
    if (args.signal) args.signal.removeEventListener('abort', onAbort);
  }

  if (!res.ok) {
    let detail = '';
    try {
      const j = (await res.json()) as { error?: string; detail?: string };
      detail = j?.error ?? j?.detail ?? '';
    } catch {
      // body 無し / 非 JSON
    }
    if (res.status === 401) throw new ApiError(401, 'トークンが正しくありません(401)');
    throw new ApiError(res.status, detail || `サーバーエラー (HTTP ${res.status})`);
  }

  return (await res.json()) as UsageResponse;
}
