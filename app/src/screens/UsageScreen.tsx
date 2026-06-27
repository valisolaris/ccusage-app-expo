import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  Pressable,
  RefreshControl,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { fetchUsage, ApiError } from '../api';
import {
  fmtCost,
  fmtTokens,
  fmtPeriodLabel,
  fmtBlockParts,
  fmtRemaining,
  fmtTime,
  shortModel,
  sessionHint,
} from '../format';
import { theme, buildModelColorMap } from '../theme';
import { Segmented } from '../components/Segmented';
import { UsageChart } from '../components/UsageChart';
import { selectSeries, selectTotals } from '../usage';
import type { Settings, UsageRow } from '../types';

interface Props {
  settings: Settings;
  onGoSettings: () => void;
}

type SourceSel = 'claude' | 'codex';
type PeriodSel = 'daily' | 'weekly' | 'monthly' | 'session' | 'blocks';

const SOURCES: { value: SourceSel; label: string }[] = [
  { value: 'claude', label: 'CLAUDE' },
  { value: 'codex', label: 'CODEX' },
];
const PERIODS: { value: PeriodSel; label: string }[] = [
  { value: 'daily', label: 'DAILY' },
  { value: 'weekly', label: 'WEEKLY' },
  { value: 'monthly', label: 'MONTHLY' },
  { value: 'session', label: 'SESSION' },
  { value: 'blocks', label: 'BLOCKS' },
];
// codex は daily/monthly/session のみ(ccusage codex に weekly/blocks が無い)。
const CODEX_PERIODS = new Set<PeriodSel>(['daily', 'monthly', 'session']);

const UNITS: Record<PeriodSel, string> = {
  daily: 'days',
  weekly: 'weeks',
  monthly: 'months',
  session: 'sessions',
  blocks: 'blocks',
};
const COL_HEADS: Record<PeriodSel, string> = {
  daily: 'DATE',
  weekly: 'WEEK',
  monthly: 'MONTH',
  session: 'SESSION',
  blocks: 'BLOCK',
};

function Center({ children }: { children: ReactNode }) {
  return <View style={styles.center}>{children}</View>;
}

export function UsageScreen({ settings, onGoSettings }: Props) {
  // queryKey と fetch で同じ正規化 URL を使い、末尾スラッシュ違い等で cache が分裂しないようにする。
  const baseUrl = settings.baseUrl.trim().replace(/\/+$/, '');
  const enabled = baseUrl.length > 0;
  const [source, setSource] = useState<SourceSel>('claude');
  const [period, setPeriod] = useState<PeriodSel>('daily');

  // codex は weekly/blocks を持たない。タブを daily/monthly/session に絞り、
  // codex へ切り替えたとき非対応 period を選んでいたら daily に戻す。
  const periodOptions = source === 'codex' ? PERIODS.filter((p) => CODEX_PERIODS.has(p.value)) : PERIODS;
  const changeSource = (s: SourceSel) => {
    if (s === 'codex' && !CODEX_PERIODS.has(period)) setPeriod('daily');
    setSource(s);
  };

  const q = useQuery({
    queryKey: ['usage', baseUrl, settings.token, source, period],
    queryFn: ({ signal }) =>
      fetchUsage({ baseUrl, token: settings.token, source, period, signal }),
    enabled,
  });

  // 期間で形が変わる(blocks は gap 除外＋正規化)。グラフは昇順、リストは新しい順。
  const series = useMemo<UsageRow[]>(
    () => selectSeries(q.data?.data, period, source),
    [q.data, period, source],
  );
  const rows = useMemo<UsageRow[]>(() => [...series].reverse(), [series]);
  // 行内コストバーの基準(期間内の最大コスト)。
  const maxCost = useMemo(() => rows.reduce((m, r) => Math.max(m, r.totalCost || 0), 0) || 1, [rows]);
  // モデル→色の対応(グラフの積み上げ・凡例・行内ドットで共有)。期間内コスト降順で安定させる。
  const modelColorMap = useMemo(() => {
    const totals = new Map<string, number>();
    for (const r of series) {
      for (const b of r.modelBreakdowns ?? []) {
        totals.set(b.modelName, (totals.get(b.modelName) ?? 0) + (b.cost ?? 0));
      }
    }
    const ordered = [...totals.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n);
    return buildModelColorMap(ordered);
  }, [series]);
  // ヘッダ合計。blocks は正規化済み series を渡して再集計の二重計算を避ける。
  const totals = useMemo(
    () => selectTotals(q.data?.data, period, source, series),
    [q.data, period, source, series],
  );

  if (!enabled) {
    return (
      <Center>
        <Text style={styles.eyebrow}>● NO ENDPOINT</Text>
        <Text style={styles.centerMsg}>サーバー URL が設定されていません。</Text>
        <Pressable style={styles.cta} onPress={onGoSettings}>
          <Text style={styles.ctaText}>設定を開く</Text>
        </Pressable>
      </Center>
    );
  }

  const unit = UNITS[period];

  return (
    <View style={styles.screen}>
      {/* コンソール: ローディング/エラー中も常に切替できるよう本体の外に置く。
          期間は5択で横が足りないため source と段を分け、期間は横幅いっぱいに均等割付。 */}
      <View style={styles.consoleTop}>
        <Segmented options={SOURCES} value={source} onChange={changeSource} />
      </View>
      <View style={styles.consoleBot}>
        <Segmented spread options={periodOptions} value={period} onChange={setPeriod} />
      </View>

      {q.isLoading ? (
        <Center>
          <ActivityIndicator color={theme.amber} />
          <Text style={styles.centerDim}>fetching usage…</Text>
        </Center>
      ) : q.isError ? (
        <Center>
          <Text style={styles.eyebrowErr}>● REQUEST FAILED</Text>
          <Text style={styles.centerMsg}>{(q.error as ApiError)?.message ?? '不明なエラー'}</Text>
          <View style={styles.ctaRow}>
            <Pressable style={styles.cta} onPress={() => q.refetch()}>
              <Text style={styles.ctaText}>再試行</Text>
            </Pressable>
            <Pressable style={[styles.cta, styles.ctaGhost]} onPress={onGoSettings}>
              <Text style={styles.ctaGhostText}>設定</Text>
            </Pressable>
          </View>
        </Center>
      ) : (
        <FlatList
          // 軸を切り替えたら別データセット。リマウントしてスクロール位置を先頭へ戻す。
          key={`${source}:${period}`}
          style={styles.screen}
          data={rows}
          // 自然キー優先。ただし ccusage が同一 sessionId を複数返す場合(OMC subagent 等)に
          // キーが重複し React 警告/描画取り違えが起きるため、位置 index を付けて必ず一意化する。
          keyExtractor={(r, i) =>
            `${r.date ?? r.week ?? r.month ?? r.sessionId ?? r.blockStart ?? 'row'}#${i}`
          }
          refreshControl={
            <RefreshControl
              refreshing={q.isRefetching}
              onRefresh={() => q.refetch()}
              tintColor={theme.amber}
            />
          }
          contentContainerStyle={rows.length === 0 ? styles.emptyContent : styles.listContent}
          ListHeaderComponent={
            <View style={styles.header}>
              {totals ? (
                <>
                  <Text style={styles.totalCost}>{fmtCost(totals.totalCost)}</Text>
                  <View style={styles.rule} />
                  <Text style={styles.totalSub}>
                    <Text style={styles.totalTok}>{fmtTokens(totals.totalTokens)}</Text>
                    <Text style={styles.totalSubDim}>
                      {' '}
                      tokens · {rows.length} {unit}
                    </Text>
                  </Text>
                </>
              ) : null}
              {q.data ? (
                <Text style={styles.updated}>
                  {q.data.cached ? 'cached · ' : 'updated '}
                  {fmtTime(q.data.fetchedAt)}
                </Text>
              ) : null}
              <UsageChart rows={series} period={period} colorMap={modelColorMap} />
              <View style={styles.listHeadRow}>
                <Text style={styles.colHead}>{COL_HEADS[period]}</Text>
                <Text style={styles.colHead}>COST</Text>
              </View>
            </View>
          }
          renderItem={({ item }) => {
            const total = item.totalCost || 0;
            const pct = Math.max(3, Math.round((total / maxCost) * 100));
            // 横バーも縦棒と同じ colorMap でモデル別に積み上げる(色は凡例/行内ドットと一致)。
            const segs = [...(item.modelBreakdowns ?? [])]
              .filter((b) => (b.cost ?? 0) > 0)
              .sort((a, b) => (b.cost ?? 0) - (a.cost ?? 0))
              .map((b) => ({
                key: b.modelName,
                value: b.cost ?? 0,
                color: modelColorMap.get(b.modelName) ?? theme.amber,
              }));
            // Σ内訳 < totalCost の不足分は中立色で補い、バー長を totalCost に一致させる。
            const segSum = segs.reduce((s, x) => s + x.value, 0);
            if (segs.length && total - segSum > 0.0001) {
              segs.push({ key: '__rest', value: total - segSum, color: theme.inkFaint });
            }
            // 内訳が無い行は単色アンバーにフォールバック。
            const barSegs = segs.length ? segs : [{ key: '__all', value: 1, color: theme.amber }];
            const denom = barSegs.reduce((s, x) => s + x.value, 0) || 1;
            // blocks は「日付 / 時刻」の2段ラベル(5時間枠の開始)。それ以外は1行。
            const blk = period === 'blocks' ? fmtBlockParts(item.blockStart) : null;
            return (
              <View style={styles.row}>
                {blk ? (
                  <View style={styles.rowDateCol}>
                    <Text style={styles.rowDate}>{blk.day}</Text>
                    <Text style={styles.rowDateSub}>{blk.hour}</Text>
                  </View>
                ) : (
                  <Text style={styles.rowDate}>{fmtPeriodLabel(item)}</Text>
                )}
                <View style={styles.rowBody}>
                  {/* session は同日複数があるため、識別ヒント(プロジェクト名/sessionId 末尾)を出す。 */}
                  {period === 'session' ? (
                    <Text style={styles.sessionHint} numberOfLines={1}>
                      {sessionHint(item)}
                    </Text>
                  ) : null}
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${pct}%` }]}>
                      {barSegs.map((s, i) => (
                        <View
                          key={`${s.key}#${i}`}
                          style={{ width: `${(s.value / denom) * 100}%`, backgroundColor: s.color }}
                        />
                      ))}
                    </View>
                  </View>
                  <Text style={styles.rowMeta} numberOfLines={1}>
                    <Text style={styles.rowTok}>{fmtTokens(item.totalTokens)}</Text>
                    <Text style={styles.rowMetaDim}> tokens</Text>
                  </Text>
                  {(item.modelBreakdowns ?? []).length > 0 ? (
                    <View style={styles.modelList}>
                      {[...item.modelBreakdowns]
                        .sort((a, b) => (b.cost ?? 0) - (a.cost ?? 0))
                        .map((b, i) => {
                          const tok =
                            (b.inputTokens || 0) +
                            (b.outputTokens || 0) +
                            (b.cacheCreationTokens || 0) +
                            (b.cacheReadTokens || 0);
                          return (
                            <View key={`${b.modelName}#${i}`} style={styles.modelChip}>
                              <View
                                style={[
                                  styles.modelDot,
                                  { backgroundColor: modelColorMap.get(b.modelName) ?? theme.inkFaint },
                                ]}
                              />
                              <Text style={styles.modelName}>{shortModel(b.modelName)}</Text>
                              <Text style={styles.modelTok}>{fmtTokens(tok)}</Text>
                            </View>
                          );
                        })}
                    </View>
                  ) : (item.modelsUsed ?? []).length > 0 ? (
                    // 内訳が無いデータでもモデル名だけは出す(旧表示のフォールバック)。
                    <Text style={styles.rowMetaDim} numberOfLines={1}>
                      {item.modelsUsed.map(shortModel).join(' / ')}
                    </Text>
                  ) : null}
                  {/* 進行中の 5 時間ブロックだけ: 燃焼レート/残り時間/着地コスト予測。
                      バッジをインライン Text にして、狭い幅でも1段落として自然に折り返す。 */}
                  {item.isActive ? (
                    <Text style={styles.liveMeta}>
                      <Text style={styles.liveBadge}>● LIVE</Text>
                      {item.projection
                        ? `  proj ${fmtCost(item.projection.totalCost)} · ` +
                          `${fmtRemaining(item.projection.remainingMinutes)} left` +
                          (item.burnRate ? ` · ${fmtCost(item.burnRate.costPerHour)}/h` : '')
                        : ''}
                    </Text>
                  ) : null}
                </View>
                <Text style={styles.rowCost}>{fmtCost(item.totalCost)}</Text>
              </View>
            );
          }}
          ListEmptyComponent={
            <Center>
              <Text style={styles.eyebrow}>● NO DATA</Text>
              <Text style={styles.centerDim}>
                {source} の {period} 使用量が見つかりません。
              </Text>
            </Center>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.bg },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 14,
    backgroundColor: theme.bg,
  },
  centerMsg: { color: theme.ink, fontSize: 14, textAlign: 'center' },
  centerDim: { color: theme.inkDim, fontFamily: theme.mono, fontSize: 12, textAlign: 'center' },
  listContent: { paddingBottom: 28 },
  emptyContent: { flexGrow: 1 },

  consoleTop: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
  },
  consoleBot: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomColor: theme.line,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },

  header: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 4 },
  eyebrow: { color: theme.amber, fontFamily: theme.mono, fontSize: 11, letterSpacing: 1.5 },
  eyebrowErr: { color: theme.danger, fontFamily: theme.mono, fontSize: 11, letterSpacing: 1.5 },
  totalCost: { color: theme.amber, fontFamily: theme.mono, fontSize: 46, fontWeight: '800', letterSpacing: -1 },
  rule: { height: 1, backgroundColor: theme.line, marginTop: 14, marginBottom: 12 },
  totalSub: { fontFamily: theme.mono, fontSize: 12.5 },
  totalTok: { color: theme.cyan, fontFamily: theme.mono, fontSize: 12.5 },
  totalSubDim: { color: theme.inkDim },
  updated: { color: theme.inkFaint, fontFamily: theme.mono, fontSize: 10.5, marginTop: 8, marginBottom: 18 },
  listHeadRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 18, marginBottom: 2 },
  colHead: { color: theme.inkFaint, fontFamily: theme.mono, fontSize: 10, letterSpacing: 1.5 },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderBottomColor: theme.line,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowDate: { color: theme.ink, fontFamily: theme.mono, fontSize: 13, width: 54 },
  rowDateCol: { width: 54 },
  rowDateSub: { color: theme.inkDim, fontFamily: theme.mono, fontSize: 11, marginTop: 2 },
  rowBody: { flex: 1, paddingHorizontal: 12, gap: 6 },
  barTrack: { height: 6, backgroundColor: theme.line, borderRadius: 3, overflow: 'hidden' },
  barFill: { height: 6, flexDirection: 'row', borderRadius: 3, overflow: 'hidden' },
  rowMeta: { fontFamily: theme.mono, fontSize: 11 },
  rowTok: { color: theme.cyan },
  rowMetaDim: { color: theme.inkFaint },
  modelList: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4, marginTop: 1 },
  modelChip: { flexDirection: 'row', alignItems: 'center' },
  modelDot: { width: 7, height: 7, borderRadius: 3.5, marginRight: 5 },
  modelName: { color: theme.inkDim, fontFamily: theme.mono, fontSize: 10.5 },
  modelTok: { color: theme.inkFaint, fontFamily: theme.mono, fontSize: 10.5, marginLeft: 6 },
  sessionHint: { color: theme.inkDim, fontFamily: theme.mono, fontSize: 10.5 },
  liveBadge: { color: '#6ee7a0', fontWeight: '700', letterSpacing: 1 },
  liveMeta: { color: theme.inkDim, fontFamily: theme.mono, fontSize: 10.5, marginTop: 1 },
  rowCost: {
    color: theme.amber,
    fontFamily: theme.mono,
    fontSize: 15,
    fontWeight: '700',
    minWidth: 74,
    textAlign: 'right',
  },

  cta: { backgroundColor: theme.amber, borderRadius: 10, paddingVertical: 11, paddingHorizontal: 20 },
  ctaText: { color: '#0a0d13', fontSize: 14, fontWeight: '800' },
  ctaRow: { flexDirection: 'row', gap: 10 },
  ctaGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: theme.line2 },
  ctaGhostText: { color: theme.ink, fontSize: 14, fontWeight: '700' },
});
