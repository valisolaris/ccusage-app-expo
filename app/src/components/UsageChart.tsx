import { memo, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import { fmtCostCompact, shortModel } from '../format';
import { theme } from '../theme';
import type { Period, UsageRow } from '../types';

interface Props {
  rows: UsageRow[]; // 時系列昇順(古い→新しい)。最新が右に来る
  period: Extract<Period, 'daily' | 'weekly' | 'monthly'>;
  colorMap: Map<string, string>; // modelName → 色(UsageScreen で生成・凡例/行内ドットと共有)
}

// gifted-charts の stack 要素(天面のみ角丸にするため radius を任意で持たせる)。
type Seg = { value: number; color: string; borderTopLeftRadius?: number; borderTopRightRadius?: number };

// "2026-05-27" -> "5/27" / "2026-05" -> "5月"
function shortLabel(row: UsageRow, period: Props['period']): string {
  if (period === 'monthly') {
    const m = (row.month ?? '').split('-')[1];
    return m ? `${Number(m)}月` : (row.month ?? '');
  }
  const src = period === 'weekly' ? (row.week ?? '') : (row.date ?? '');
  const parts = src.split('-');
  return parts.length === 3 ? `${Number(parts[1])}/${Number(parts[2])}` : src;
}

// rows は呼び出し側で useMemo 済み(安定参照)。クエリ状態(isRefetching/cached)の
// トグルで親が再描画しても、本チャート(最も重い BarChart)の再計算/再描画を避ける。
function UsageChartBase({ rows, period, colorMap }: Props) {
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

  const maxCost = useMemo(() => Math.max(0, ...rows.map((r) => r.totalCost ?? 0)), [rows]);

  if (rows.length === 0) return null;

  // 日次は本数が多い。日付を縦表示にして棒を横へ広げ、横スクロールで全日読めるようにする。
  const dense = period === 'daily';
  // 週次も履歴が伸びると本数が増えるため、月次以外はスクロール許可(scrollToEnd で最新側を表示)。
  const scrollable = period !== 'monthly';
  const legend = [...colorMap.entries()];

  return (
    <View style={styles.wrap}>
      <Text style={styles.caption}>COST TREND · BY MODEL</Text>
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
      {legend.length > 0 ? (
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
  caption: {
    color: theme.inkFaint,
    fontFamily: theme.mono,
    fontSize: 10,
    letterSpacing: 1.5,
    marginBottom: 12,
  },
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
