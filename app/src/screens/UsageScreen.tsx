import { useMemo } from 'react';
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
import { fmtCost, fmtTokens, fmtPeriodLabel, fmtTime, shortModel } from '../format';
import { theme } from '../theme';
import type { Settings, UsageRow } from '../types';

interface Props {
  settings: Settings;
  onGoSettings: () => void;
}

function Center({ children }: { children: ReactNode }) {
  return <View style={styles.center}>{children}</View>;
}

export function UsageScreen({ settings, onGoSettings }: Props) {
  const enabled = settings.baseUrl.trim().length > 0;

  const q = useQuery({
    queryKey: ['usage', settings.baseUrl, settings.token, 'claude', 'daily'],
    queryFn: ({ signal }) =>
      fetchUsage({
        baseUrl: settings.baseUrl,
        token: settings.token,
        source: 'claude',
        period: 'daily',
        signal,
      }),
    enabled,
  });

  const rows = useMemo<UsageRow[]>(() => {
    const daily = q.data?.data.daily ?? [];
    return [...daily].reverse(); // 新しい日付を上に
  }, [q.data]);

  // 行内コストバーの基準(期間内の最大コスト)。signature 要素。
  const maxCost = useMemo(() => rows.reduce((m, r) => Math.max(m, r.totalCost || 0), 0) || 1, [rows]);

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

  if (q.isLoading) {
    return (
      <Center>
        <ActivityIndicator color={theme.amber} />
        <Text style={styles.centerDim}>fetching usage…</Text>
      </Center>
    );
  }

  if (q.isError) {
    const e = q.error as ApiError;
    return (
      <Center>
        <Text style={styles.eyebrowErr}>● REQUEST FAILED</Text>
        <Text style={styles.centerMsg}>{e?.message ?? '不明なエラー'}</Text>
        <View style={styles.ctaRow}>
          <Pressable style={styles.cta} onPress={() => q.refetch()}>
            <Text style={styles.ctaText}>再試行</Text>
          </Pressable>
          <Pressable style={[styles.cta, styles.ctaGhost]} onPress={onGoSettings}>
            <Text style={styles.ctaGhostText}>設定</Text>
          </Pressable>
        </View>
      </Center>
    );
  }

  const totals = q.data?.data.totals;

  return (
    <FlatList
      style={styles.screen}
      data={rows}
      keyExtractor={(r, i) => r.date ?? r.month ?? String(i)}
      refreshControl={
        <RefreshControl refreshing={q.isRefetching} onRefresh={() => q.refetch()} tintColor={theme.amber} />
      }
      contentContainerStyle={rows.length === 0 ? styles.emptyContent : styles.listContent}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.eyebrow}>● CCUSAGE · CLAUDE · DAILY</Text>
          {totals ? (
            <>
              <Text style={styles.totalCost}>{fmtCost(totals.totalCost)}</Text>
              <View style={styles.rule} />
              <Text style={styles.totalSub}>
                <Text style={styles.totalTok}>{fmtTokens(totals.totalTokens)}</Text>
                <Text style={styles.totalSubDim}> tokens · {rows.length} days</Text>
              </Text>
            </>
          ) : null}
          {q.data ? (
            <Text style={styles.updated}>
              {q.data.cached ? 'cached · ' : 'updated '}
              {fmtTime(q.data.fetchedAt)}
            </Text>
          ) : null}
          <View style={styles.listHeadRow}>
            <Text style={styles.colHead}>DATE</Text>
            <Text style={styles.colHead}>COST</Text>
          </View>
        </View>
      }
      renderItem={({ item }) => {
        const pct = Math.max(3, Math.round(((item.totalCost || 0) / maxCost) * 100));
        return (
          <View style={styles.row}>
            <Text style={styles.rowDate}>{fmtPeriodLabel(item)}</Text>
            <View style={styles.rowBody}>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${pct}%` }]} />
              </View>
              <Text style={styles.rowMeta} numberOfLines={1}>
                <Text style={styles.rowTok}>{fmtTokens(item.totalTokens)}</Text>
                <Text style={styles.rowModel}>{'  '}{(item.modelsUsed ?? []).map(shortModel).join(' / ')}</Text>
              </Text>
            </View>
            <Text style={styles.rowCost}>{fmtCost(item.totalCost)}</Text>
          </View>
        );
      }}
      ListEmptyComponent={
        <Center>
          <Text style={styles.centerDim}>データがありません。</Text>
        </Center>
      }
    />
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

  header: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 4 },
  eyebrow: { color: theme.amber, fontFamily: theme.mono, fontSize: 11, letterSpacing: 1.5, marginBottom: 16 },
  eyebrowErr: { color: theme.danger, fontFamily: theme.mono, fontSize: 11, letterSpacing: 1.5 },
  totalCost: { color: theme.amber, fontFamily: theme.mono, fontSize: 46, fontWeight: '800', letterSpacing: -1 },
  rule: { height: 1, backgroundColor: theme.line, marginTop: 14, marginBottom: 12 },
  totalSub: { fontFamily: theme.mono, fontSize: 12.5 },
  totalTok: { color: theme.cyan, fontFamily: theme.mono, fontSize: 12.5 },
  totalSubDim: { color: theme.inkDim },
  updated: { color: theme.inkFaint, fontFamily: theme.mono, fontSize: 10.5, marginTop: 8 },
  listHeadRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 24, marginBottom: 2 },
  colHead: { color: theme.inkFaint, fontFamily: theme.mono, fontSize: 10, letterSpacing: 1.5 },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderBottomColor: theme.line,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowDate: { color: theme.ink, fontFamily: theme.mono, fontSize: 13, width: 50 },
  rowBody: { flex: 1, paddingHorizontal: 12, gap: 6 },
  barTrack: { height: 6, backgroundColor: theme.line, borderRadius: 3, overflow: 'hidden' },
  barFill: { height: 6, backgroundColor: theme.amber, borderRadius: 3 },
  rowMeta: { fontFamily: theme.mono, fontSize: 11 },
  rowTok: { color: theme.cyan },
  rowModel: { color: theme.inkFaint },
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
