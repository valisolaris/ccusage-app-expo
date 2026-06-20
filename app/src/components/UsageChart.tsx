import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import { fmtCost } from '../format';
import { theme } from '../theme';
import type { Period, UsageRow } from '../types';

interface Props {
  rows: UsageRow[];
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

export function UsageChart({ rows, period }: Props) {
  const data = useMemo(
    () =>
      rows.map((r) => ({
        value: r.totalCost ?? 0,
        label: shortLabel(r, period),
        frontColor: theme.cost,
      })),
    [rows, period],
  );

  const maxCost = useMemo(() => Math.max(0, ...rows.map((r) => r.totalCost ?? 0)), [rows]);

  if (rows.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>コスト推移</Text>
      <BarChart
        data={data}
        height={180}
        barWidth={22}
        spacing={16}
        initialSpacing={12}
        barBorderRadius={4}
        frontColor={theme.cost}
        yAxisThickness={0}
        xAxisThickness={0}
        noOfSections={4}
        maxValue={maxCost > 0 ? maxCost * 1.15 : 1}
        yAxisTextStyle={styles.axis}
        xAxisLabelTextStyle={styles.axis}
        formatYLabel={(v: string) => fmtCost(Number(v))}
        rulesColor={theme.border}
        rulesType="solid"
        isAnimated
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: theme.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 16,
    marginHorizontal: 20,
    marginBottom: 12,
  },
  title: { color: theme.textDim, fontSize: 12, marginBottom: 12 },
  axis: { color: theme.textDim, fontSize: 10 },
});
