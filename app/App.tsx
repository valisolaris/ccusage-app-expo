import { useEffect, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UsageScreen } from './src/screens/UsageScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { loadSettings, saveSettings } from './src/storage';
import { theme } from './src/theme';
import type { Settings } from './src/types';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000, refetchOnWindowFocus: false },
  },
});

type Tab = 'usage' | 'settings';

export default function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [tab, setTab] = useState<Tab>('usage');

  useEffect(() => {
    loadSettings().then((s) => {
      setSettings(s);
      if (!s.baseUrl) setTab('settings'); // 初回は設定画面へ誘導
    });
  }, []);

  async function handleSave(s: Settings) {
    await saveSettings(s);
    setSettings(s);
    setTab('usage');
  }

  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaView style={styles.root}>
        <StatusBar style="light" />
        <View style={styles.body}>
          {settings === null ? (
            <View style={styles.loading}>
              <ActivityIndicator color={theme.amber} />
            </View>
          ) : tab === 'usage' ? (
            <UsageScreen settings={settings} onGoSettings={() => setTab('settings')} />
          ) : (
            <SettingsScreen initial={settings} onSave={handleSave} />
          )}
        </View>
        <View style={styles.tabbar}>
          <TabButton label="USAGE" active={tab === 'usage'} onPress={() => setTab('usage')} />
          <TabButton label="SETTINGS" active={tab === 'settings'} onPress={() => setTab('settings')} />
        </View>
      </SafeAreaView>
    </QueryClientProvider>
  );
}

function TabButton({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.tab} onPress={onPress}>
      <View style={[styles.tabInd, active && styles.tabIndOn]} />
      <Text style={[styles.tabText, active && styles.tabTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  body: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabbar: {
    flexDirection: 'row',
    borderTopColor: theme.line,
    borderTopWidth: StyleSheet.hairlineWidth,
    backgroundColor: theme.surface,
    paddingBottom: 4,
  },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center', gap: 6 },
  tabInd: { height: 2, width: 26, borderRadius: 2, backgroundColor: 'transparent' },
  tabIndOn: { backgroundColor: theme.amber },
  tabText: { color: theme.inkFaint, fontFamily: theme.mono, fontSize: 11, letterSpacing: 1.5 },
  tabTextOn: { color: theme.amber },
});
