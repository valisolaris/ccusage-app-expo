// 中継サーバ GET /api/usage の返却、および ccusage <period> --json のデータ構造の型。
// サーバは ccusage の出力をそのまま data に載せて返す(server/src/index.js 参照)。

export type Source = 'claude' | 'codex' | 'opencode';
export type Period = 'daily' | 'weekly' | 'monthly' | 'session' | 'blocks';

export interface ModelBreakdown {
  modelName: string;
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
  cost: number;
}

// 進行中(active)の 5 時間ブロックにだけ存在する燃焼レート / 着地予測。
export interface BlockBurnRate {
  tokensPerMinute: number;
  tokensPerMinuteForIndicator: number;
  costPerHour: number;
}
export interface BlockProjection {
  totalTokens: number;
  totalCost: number;
  remainingMinutes: number;
}

// 全期間で共通の集計行(画面/グラフはこの形だけ見る)。
// 期間ごとに「キー」だけが変わる:
//   daily=date("YYYY-MM-DD") / weekly=week(週開始日) / monthly=month("YYYY-MM")
//   session=sessionId + lastActivity("YYYY-MM-DD")
//   blocks=blockStart/blockEnd(ISO・5時間枠)+ isActive。blocks は modelBreakdowns を持たない。
// blocks は ccusage の RawBlock を usage.ts の selectSeries() でこの形へ正規化する。
export interface UsageRow {
  date?: string;
  week?: string;
  month?: string;
  sessionId?: string;
  lastActivity?: string;
  blockStart?: string;
  blockEnd?: string;
  isActive?: boolean;
  burnRate?: BlockBurnRate | null;
  projection?: BlockProjection | null;
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
  totalTokens: number;
  totalCost: number;
  modelsUsed: string[];
  modelBreakdowns: ModelBreakdown[];
}

// ccusage blocks --json の 1 要素(生データ)。他期間と構造が違う:
// costUSD(≠totalCost)/ tokenCounts(キー名違い)/ models(≠modelsUsed)/ modelBreakdowns 無し /
// isGap(空白枠)/ isActive(進行中)。usage.ts で UsageRow に正規化する。
export interface RawBlock {
  id: string;
  startTime: string;
  endTime: string;
  actualEndTime: string;
  isActive: boolean;
  isGap: boolean;
  entries: number;
  tokenCounts: {
    inputTokens: number;
    outputTokens: number;
    cacheCreationInputTokens: number;
    cacheReadInputTokens: number;
  };
  totalTokens: number;
  costUSD: number;
  models: string[];
  burnRate: BlockBurnRate | null;
  projection: BlockProjection | null;
}

// ccusage codex <period> --json の 1 要素(生データ)。claude とほぼ同形だが:
//   costUSD(≠totalCost) / models(オブジェクト ≠ modelBreakdowns/modelsUsed 配列) / modelBreakdowns 無し。
// codex は per-model コストを持たないため、正規化後の modelBreakdowns は空(=グラフ/バーは単色フォールバック)。
// date / month / sessionId / lastActivity / 各トークンのキー名は claude と同じ。
export interface RawCodexRow {
  date?: string;
  month?: string;
  sessionId?: string;
  lastActivity?: string;
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
  reasoningOutputTokens?: number;
  totalTokens: number;
  costUSD: number;
  models: Record<string, unknown>;
}

export interface UsageTotals {
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
  totalTokens: number;
  totalCost: number;
}

// ccusage <period> --json の data 部。期間で配列キーが変わる。
// blocks は totals を返さない(usage.ts の selectTotals が自前集計)ため totals は optional。
// 注意: source=codex のときは daily/monthly/sessions に RawCodexRow[](costUSD/models 形)が入る。
//   claude と配列キーを共有するため型は UsageRow[] のままにし、usage.ts の selectSeries/selectTotals が
//   source で判別して正規化する。これらの配列は画面から直接読まず、必ず usage.ts 経由で参照すること。
export interface UsageData {
  daily?: UsageRow[];
  weekly?: UsageRow[];
  monthly?: UsageRow[];
  sessions?: UsageRow[];
  blocks?: RawBlock[];
  totals?: UsageTotals;
}

// 中継サーバの返却 payload。
export interface UsageResponse {
  source: Source;
  period: Period;
  fetchedAt: string;
  data: UsageData;
  cached?: boolean;
}

// 接続設定(SettingsScreen で編集 / storage に永続化)。
export interface Settings {
  baseUrl: string; // 例: http://192.168.3.12:4000
  token: string; // Bearer トークン
}
