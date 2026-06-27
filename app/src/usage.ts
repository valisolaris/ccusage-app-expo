// 期間ごとに形の違う ccusage の出力を、画面/グラフが扱う共通の UsageRow[] / UsageTotals へ揃える。
// claude: daily/weekly/monthly/session はほぼそのまま。blocks だけ構造が違うので正規化する。
// codex : costUSD/models(オブジェクト)を持つ別形なので、daily/monthly/session をここで正規化する。
import type { Period, RawBlock, RawCodexRow, Source, UsageData, UsageRow, UsageTotals } from './types';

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

// codex の生行(costUSD/models オブジェクト)を UsageRow 形へ正規化する。
// codex は per-model コストを持たない(models の各値はトークンのみ)ため、modelBreakdowns は空にする。
// 按分はしない(= ccusage が出さない値を中継/アプリで再計算しない方針)。色分けは単色フォールバック。
function codexToRow(r: RawCodexRow): UsageRow {
  return {
    date: r.date,
    month: r.month,
    sessionId: r.sessionId,
    lastActivity: r.lastActivity,
    inputTokens: r.inputTokens ?? 0,
    outputTokens: r.outputTokens ?? 0,
    cacheCreationTokens: r.cacheCreationTokens ?? 0,
    cacheReadTokens: r.cacheReadTokens ?? 0,
    totalTokens: r.totalTokens ?? 0,
    totalCost: r.costUSD ?? 0,
    modelsUsed: Object.keys(r.models ?? {}),
    modelBreakdowns: [],
  };
}

// 期間に応じた時系列(昇順=古い→新しい)を UsageRow[] で返す。
// blocks は gap(活動の無い空白枠)を除外する。codex は costUSD/models を正規化する。
export function selectSeries(
  data: UsageData | undefined,
  period: Period,
  source: Source = 'claude',
): UsageRow[] {
  if (!data) return [];
  // codex は daily/monthly/session のみ(weekly/blocks 非対応)。生形を UsageRow へ正規化する。
  if (source === 'codex') {
    const raw =
      period === 'daily' ? data.daily :
      period === 'monthly' ? data.monthly :
      period === 'session' ? data.sessions :
      undefined;
    return ((raw ?? []) as unknown as RawCodexRow[]).map(codexToRow);
  }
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

// ヘッダの合計。
// claude の daily/weekly/monthly/session は ccusage の totals をそのまま使う。
// codex の totals は costUSD(≠totalCost)なので totalCost へ写す。
// blocks は totals を返さないので、非gap枠から自前集計する(rows を渡せば再正規化を避けられる)。
export function selectTotals(
  data: UsageData | undefined,
  period: Period,
  source: Source = 'claude',
  rows?: UsageRow[],
): UsageTotals | undefined {
  if (!data) return undefined;
  if (source === 'codex') {
    const t = data.totals as (UsageTotals & { costUSD?: number }) | undefined;
    if (!t) return undefined;
    return { ...t, totalCost: t.totalCost ?? t.costUSD ?? 0 };
  }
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
