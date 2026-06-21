import { memo, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import { fmtCostCompact } from '../format';
import { theme } from '../theme';
import type { Period, UsageRow } from '../types';

interface Props {
  rows: UsageRow[]; // 時系列昇順(古い→新しい)。最新が右に来る
  period: Extract<Period, 'daily' | 'monthly'>;
}

// "2026-05-27" -> "5/27" / "2026-05" -> "5月"
function shortLabel(row: UsageRow, period: Props['period']): string {
  if (period === 'monthly') {
    const m = (row.month ?? '').split('-')[1];
    return m ? `${Number(m)}月` : (row.month ?? '');
  }
  const parts = (row.date ?? '').split('-');
  return parts.length === 3 ? `${Number(parts[1])}/${Number(parts[2])}` : (row.date ?? '');
}

// rows は呼び出し側で useMemo 済み(安定参照)。クエリ状態(isRefetching/cached)の
// トグルで親が再描画しても、本チャート(最も重い BarChart)の再計算/再描画を避ける。
function UsageChartBase({ rows, period }: Props) {
  const data = useMemo(
    () =>
      rows.map((r) => ({
        value: r.totalCost ?? 0,
        label: shortLabel(r, period),
      })),
    [rows, period],
  );

  const maxCost = useMemo(() => Math.max(0, ...rows.map((r) => r.totalCost ?? 0)), [rows]);

  if (rows.length === 0) return null;

  // 日次は本数が多いので細め、月次は太めに。盤面に溶け込むよう枠は付けない。
  const dense = period === 'daily';

  return (
    <View style={styles.wrap}>
      <Text style={styles.caption}>COST TREND</Text>
      <BarChart
        data={data}
        height={150}
        barWidth={dense ? 9 : 26}
        spacing={dense ? 7 : 18}
        initialSpacing={10}
        endSpacing={8}
        barBorderTopLeftRadius={3}
        barBorderTopRightRadius={3}
        frontColor={theme.amber}
        gradientColor={theme.amberSoft}
        showGradient
        yAxisThickness={0}
        xAxisThickness={0}
        noOfSections={3}
        maxValue={maxCost > 0 ? maxCost * 1.15 : 1}
        yAxisTextStyle={styles.axis}
        xAxisLabelTextStyle={styles.axis}
        formatYLabel={(v: string) => fmtCostCompact(Number(v))}
        rulesColor={theme.line}
        rulesType="dashed"
        dashWidth={3}
        dashGap={4}
        scrollToEnd
        disableScroll={!dense}
      />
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
});
