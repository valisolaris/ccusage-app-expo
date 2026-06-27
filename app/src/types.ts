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

// daily / weekly / monthly 共通の集計行。
// daily は date("YYYY-MM-DD")、weekly は week(週開始日 "YYYY-MM-DD")、
// monthly は month("YYYY-MM")を持つ(UsageChart.tsx / fmtPeriodLabel が三者対応)。
export interface UsageRow {
  date?: string;
  week?: string;
  month?: string;
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
  totalTokens: number;
  totalCost: number;
  modelsUsed: string[];
  modelBreakdowns: ModelBreakdown[];
}

export interface UsageTotals {
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
  totalTokens: number;
  totalCost: number;
}

// ccusage <period> --json の data 部。期間で配列キーが変わる(daily/weekly/monthly)。
export interface UsageData {
  daily?: UsageRow[];
  weekly?: UsageRow[];
  monthly?: UsageRow[];
  totals: UsageTotals;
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
