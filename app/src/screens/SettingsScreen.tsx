import { useState } from 'react';
import { ScrollView, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { theme } from '../theme';
import type { Settings } from '../types';

interface Props {
  initial: Settings;
  onSave: (s: Settings) => void;
}

export function SettingsScreen({ initial, onSave }: Props) {
  const [baseUrl, setBaseUrl] = useState(initial.baseUrl);
  const [token, setToken] = useState(initial.token);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.eyebrow}>● CCUSAGE · SETTINGS</Text>
      <Text style={styles.title}>接続設定</Text>

      <Text style={styles.label}>SERVER URL</Text>
      <TextInput
        style={styles.input}
        value={baseUrl}
        onChangeText={setBaseUrl}
        placeholder="http://192.168.3.12:4000"
        placeholderTextColor={theme.inkFaint}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        inputMode="url"
      />
      <Text style={styles.hint}>
        PC の中継サーバを指定。Web は localhost、同一 WiFi の実機は LAN IP、外出先は Tailscale アドレス。
      </Text>

      <Text style={styles.label}>API TOKEN</Text>
      <TextInput
        style={styles.input}
        value={token}
        onChangeText={setToken}
        placeholder="server/.env の API_TOKEN"
        placeholderTextColor={theme.inkFaint}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
      />
      <Text style={styles.hint}>
        トークンは端末内のセキュアストレージに保存されます(クラウド送信なし)。
      </Text>

      <Pressable style={styles.btn} onPress={() => onSave({ baseUrl, token })}>
        <Text style={styles.btnText}>保存して表示</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.bg },
  content: { padding: 20, paddingTop: 22, paddingBottom: 40 },
  eyebrow: { color: theme.amber, fontFamily: theme.mono, fontSize: 11, letterSpacing: 1.5 },
  title: { color: theme.ink, fontSize: 24, fontWeight: '800', marginTop: 8, marginBottom: 14 },
  label: {
    color: theme.inkFaint,
    fontFamily: theme.mono,
    fontSize: 10.5,
    letterSpacing: 1.5,
    marginBottom: 7,
    marginTop: 18,
  },
  input: {
    backgroundColor: theme.surface,
    borderColor: theme.line2,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: theme.ink,
    fontFamily: theme.mono,
    fontSize: 14,
  },
  hint: { color: theme.inkFaint, fontSize: 12, marginTop: 7, lineHeight: 17 },
  btn: {
    backgroundColor: theme.amber,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 30,
  },
  btnText: { color: '#0a0d13', fontSize: 15, fontWeight: '800' },
});
