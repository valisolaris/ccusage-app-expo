import { memo, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BarChart, LineChart } from 'react-native-gifted-charts';
import { fmtCostCompact, shortModel } from '../format';
import { theme } from '../theme';
import type { Period, UsageRow } from '../types';

interface Props {
  rows: UsageRow[]; // 時系列昇順(古い→新しい)。最新が右に来る
  period: Period;
  colorMap: Map<string, string>; // modelName → 色(UsageScreen で生成・凡例/行内ドットと共有)
}

// gifted-charts の stack 要素(天面のみ角丸にするため radius を任意で持たせる)。
type Seg = { value: number; color: string; borderTopLeftRadius?: number; borderTopRightRadius?: number };

// グラフの表示モード。bars=期間別の積み上げ棒 / cumul=累積コストの折れ線。
type ChartMode = 'bars' | 'cumul';

// X 軸ラベル。daily/weekly/session date -> "5/27" / monthly -> "5月" / blocks -> "5/27"(枠開始日)
function shortLabel(row: UsageRow, period: Period): string {
  if (period === 'monthly') {
    const m = (row.month ?? '').split('-')[1];
    return m ? `${Number(m)}月` : (row.month ?? '');
  }
  if (period === 'blocks') {
    const d = row.blockStart ? new Date(row.blockStart) : null;
    return d && !isNaN(d.getTime()) ? `${d.getMonth() + 1}/${d.getDate()}` : '';
  }
  const src =
    period === 'weekly'
      ? (row.week ?? '')
      : period === 'session'
        ? (row.lastActivity ?? '')
        : (row.date ?? '');
  const parts = src.split('-');
  // 日が ISO 日時で来ても parseInt が数値部だけ拾う(6/NaN を防ぐ)。
  return parts.length === 3 ? `${parseInt(parts[1], 10)}/${parseInt(parts[2], 10)}` : src;
}

// rows は呼び出し側で useMemo 済み(安定参照)。クエリ状態(isRefetching/cached)の
// トグルで親が再描画しても、本チャート(最も重い BarChart)の再計算/再描画を避ける。
function UsageChartBase({ rows, period, colorMap }: Props) {
  // 既定は積み上げ棒。トグルで累積折れ線へ。期間/source を切り替えると
  // FlatList のリマウントで本コンポーネントも作り直され、自然と bars に戻る。
  const [mode, setMode] = useState<ChartMode>('bars');

  // 1本=1日/1月を modelBreakdowns のコストでモデル別に積み上げる。
  // 積み上げ順は colorMap のキー順(=コスト降順)に合わせ、コスト大のモデルを下に置いて安定させる。
  const stackData = useMemo(() => {
    const order = [...colorMap.keys()];
    const idx = new Map(order.map((n, i) => [n, i]));
    return rows.map((r) => {
      const segs: Seg[] = (r.modelBreakdowns ?? [])
        .filter((b) => (b.cost ?? 0) > 0)
        .sort((a, b) => (idx.get(a.modelName) ?? 99) - (idx.get(b.modelName) ?? 99))
        .map((b) => ({ value: b.cost ?? 0, color: colorMap.get(b.modelName) ?? theme.amber }));
      // 部分的に内訳が欠けている(Σ内訳 < totalCost)場合、不足分を中立色で補い、
      // 棒の高さを行の totalCost に一致させる(積み上げが実コストより低く見えるのを防ぐ)。
      const total = r.totalCost ?? 0;
      const segSum = segs.reduce((s, x) => s + x.value, 0);
      if (segs.length && total - segSum > 0.0001) {
        segs.push({ value: total - segSum, color: theme.inkFaint });
      }
      // 内訳が無い行は totalCost を単色で(全欠損時のフォールバック)。
      const stacks: Seg[] = segs.length ? segs : [{ value: total, color: theme.amber }];
      // 一番上のセグメントだけ天面を角丸に。
      const last = stacks.length - 1;
      stacks[last] = { ...stacks[last], borderTopLeftRadius: 3, borderTopRightRadius: 3 };
      return { stacks, label: shortLabel(r, period) };
    });
  }, [rows, period, colorMap]);

  // 累積コスト = totalCost を時系列昇順で足し上げた単一線(終点=ヘッダ合計)。
  // NaN/Infinity が混じると以降の点が全部壊れるので、API 境界の値は有限数だけ加算する。
  // 最大値は同じループで走査中の最大を取る(返金等で負の増分が来ても「最後の値」より堅牢)。
  const cumul = useMemo(() => {
    let acc = 0;
    let max = 0;
    const data = rows.map((r) => {
      acc += Number.isFinite(r.totalCost) ? r.totalCost : 0;
      if (acc > max) max = acc;
      return { value: acc, label: shortLabel(r, period) };
    });
    return { data, max };
  }, [rows, period]);

  const maxCost = useMemo(() => Math.max(0, ...rows.map((r) => r.totalCost ?? 0)), [rows]);

  if (rows.length === 0) return null;

  // daily/session/blocks は本数が多い。ラベルを縦表示にして棒を細く詰め、横スクロールで全件読めるように。
  const dense = period === 'daily' || period === 'session' || period === 'blocks';
  // 履歴が伸びると本数が増えるため、月次以外はスクロール許可(scrollToEnd で最新側を表示)。
  const scrollable = period !== 'monthly';
  const legend = [...colorMap.entries()];
  // モード/期間でキャプションを出し分け。累積は単一線・blocks は単色・session はモデル別・他は時系列。
  const caption =
    mode === 'cumul'
      ? 'CUMULATIVE COST'
      : period === 'blocks'
        ? 'COST · 5H BLOCKS'
        : period === 'session'
          ? 'COST · BY SESSION'
          : 'COST TREND · BY MODEL';

  return (
    <View style={styles.wrap}>
      <View style={styles.capRow}>
        <Text style={styles.caption}>{caption}</Text>
        {/* 計器盤のモードスイッチ(Segmented と同じ意匠: アクティブ=アンバー文字＋下線)。 */}
        <View style={styles.toggle}>
          {(['bars', 'cumul'] as const).map((m) => {
            const on = mode === m;
            return (
              <Pressable
                key={m}
                onPress={() => setMode(m)}
                style={styles.toggleOpt}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.toggleText, on && styles.toggleTextOn]}>
                  {m === 'bars' ? 'BARS' : 'CUMUL'}
                </Text>
                <View style={[styles.toggleInd, on && styles.toggleIndOn]} />
              </Pressable>
            );
          })}
        </View>
      </View>

      {mode === 'bars' ? (
        <BarChart
          stackData={stackData}
          height={150}
          barWidth={dense ? 13 : 26}
          spacing={dense ? 13 : 18}
          initialSpacing={10}
          endSpacing={8}
          yAxisThickness={0}
          xAxisThickness={0}
          noOfSections={3}
          maxValue={maxCost > 0 ? maxCost * 1.15 : 1}
          yAxisTextStyle={styles.axis}
          xAxisLabelTextStyle={styles.axis}
          rotateLabel={dense}
          labelsDistanceFromXaxis={dense ? 6 : 3}
          formatYLabel={(v: string) => fmtCostCompact(Number(v))}
          rulesColor={theme.line}
          rulesType="dashed"
          dashWidth={3}
          dashGap={4}
          scrollToEnd
          disableScroll={!scrollable}
        />
      ) : (
        <LineChart
          data={cumul.data}
          height={150}
          spacing={dense ? 24 : 44}
          initialSpacing={12}
          endSpacing={10}
          thickness={2}
          color={theme.amber}
          // 本数が多い期間は点が潰れるので非表示。少ない期間だけ小さなドットを出す。
          hideDataPoints={dense}
          dataPointsColor={theme.amber}
          dataPointsRadius={3}
          yAxisThickness={0}
          xAxisThickness={0}
          noOfSections={3}
          maxValue={cumul.max > 0 ? cumul.max * 1.15 : 1}
          yAxisTextStyle={styles.axis}
          xAxisLabelTextStyle={styles.axis}
          rotateLabel={dense}
          xAxisLabelsVerticalShift={dense ? 6 : 3}
          formatYLabel={(v: string) => fmtCostCompact(Number(v))}
          rulesColor={theme.line}
          rulesType="dashed"
          dashWidth={3}
          dashGap={4}
          scrollToEnd
          disableScroll={!scrollable}
        />
      )}

      {/* 凡例(モデル別の色)は積み上げ棒のときだけ。累積は単一線なので出さない。 */}
      {mode === 'bars' && legend.length > 0 ? (
        <View style={styles.legend}>
          {legend.map(([name, color]) => (
            <View key={name} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: color }]} />
              <Text style={styles.legendLabel}>{shortModel(name)}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export const UsageChart = memo(UsageChartBase);

const styles = StyleSheet.create({
  wrap: { paddingTop: 6, paddingBottom: 10 },
  capRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  caption: {
    color: theme.inkFaint,
    fontFamily: theme.mono,
    fontSize: 10,
    letterSpacing: 1.5,
  },
  toggle: { flexDirection: 'row', gap: 12 },
  toggleOpt: { alignItems: 'center', gap: 4 },
  toggleText: { color: theme.inkFaint, fontFamily: theme.mono, fontSize: 11, letterSpacing: 0.5 },
  toggleTextOn: { color: theme.amber },
  toggleInd: { height: 2, width: '100%', minWidth: 16, borderRadius: 2, backgroundColor: 'transparent' },
  toggleIndOn: { backgroundColor: theme.amber },
  axis: { color: theme.inkFaint, fontFamily: theme.mono, fontSize: 9.5 },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 14,
    rowGap: 6,
    marginTop: 14,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center' },
  legendDot: { width: 8, height: 8, borderRadius: 2, marginRight: 6 },
  legendLabel: { color: theme.inkDim, fontFamily: theme.mono, fontSize: 10.5 },
});
