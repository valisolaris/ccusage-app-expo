// 期間ごとに形の違う ccusage の出力を、画面/グラフが扱う共通の UsageRow[] / UsageTotals へ揃える。
// daily/weekly/monthly/session はほぼそのまま。blocks だけ構造が違うのでここで正規化する。
import type { Period, RawBlock, UsageData, UsageRow, UsageTotals } from './types';

// blocks の生データ(5時間枠)を UsageRow 形へ正規化する。
// costUSD→totalCost / tokenCounts(キー名違い)→共通キー / models→modelsUsed。
// blocks にモデル別内訳は無いので modelBreakdowns は空(=グラフ/バーは単色フォールバック)。
function blockToRow(b: RawBlock): UsageRow {
  const tc = b.tokenCounts ?? {
    inputTokens: 0,
    outputTokens: 0,
    cacheCreationInputTokens: 0,
    cacheReadInputTokens: 0,
  };
  return {
    blockStart: b.startTime,
    blockEnd: b.endTime,
    isActive: b.isActive,
    burnRate: b.burnRate,
    projection: b.projection,
    inputTokens: tc.inputTokens ?? 0,
    outputTokens: tc.outputTokens ?? 0,
    cacheCreationTokens: tc.cacheCreationInputTokens ?? 0,
    cacheReadTokens: tc.cacheReadInputTokens ?? 0,
    totalTokens: b.totalTokens ?? 0,
    totalCost: b.costUSD ?? 0,
    modelsUsed: b.models ?? [],
    modelBreakdowns: [],
  };
}

// 期間に応じた時系列(昇順=古い→新しい)を UsageRow[] で返す。
// blocks は gap(活動の無い空白枠)を除外する。
export function selectSeries(data: UsageData | undefined, period: Period): UsageRow[] {
  if (!data) return [];
  switch (period) {
    case 'blocks':
      return (data.blocks ?? []).filter((b) => !b.isGap).map(blockToRow);
    case 'session':
      return data.sessions ?? [];
    case 'daily':
      return data.daily ?? [];
    case 'weekly':
      return data.weekly ?? [];
    case 'monthly':
      return data.monthly ?? [];
    default:
      return [];
  }
}

// ヘッダの合計。daily/weekly/monthly/session は ccusage の totals をそのまま使う。
// blocks は totals を返さないので、非gap枠から自前集計する。
// blocks のとき rows(= selectSeries 済みの系列)を渡せば再正規化を避けられる。
export function selectTotals(
  data: UsageData | undefined,
  period: Period,
  rows?: UsageRow[],
): UsageTotals | undefined {
  if (!data) return undefined;
  if (period !== 'blocks') return data.totals;
  const blocks = rows ?? selectSeries(data, 'blocks');
  if (blocks.length === 0) return undefined;
  return blocks.reduce<UsageTotals>(
    (acc, r) => ({
      inputTokens: acc.inputTokens + r.inputTokens,
      outputTokens: acc.outputTokens + r.outputTokens,
      cacheCreationTokens: acc.cacheCreationTokens + r.cacheCreationTokens,
      cacheReadTokens: acc.cacheReadTokens + r.cacheReadTokens,
      totalTokens: acc.totalTokens + r.totalTokens,
      totalCost: acc.totalCost + r.totalCost,
    }),
    {
      inputTokens: 0,
      outputTokens: 0,
      cacheCreationTokens: 0,
      cacheReadTokens: 0,
      totalTokens: 0,
      totalCost: 0,
    },
  );
}
