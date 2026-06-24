import { View, Text, Pressable, StyleSheet } from 'react-native';
import { theme } from '../theme';

interface Option<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  caption?: string; // 左の小見出し(例: PER)。省略時はラベルごと非表示
  options: Option<T>[];
  value: T;
  onChange: (v: T) => void;
}

// 計器盤の「モードスイッチ」。アクティブ=アンバー文字＋アンバー下線(下部タブと同じ意匠)。
export function Segmented<T extends string>({ caption, options, value, onChange }: Props<T>) {
  return (
    <View style={styles.group}>
      {caption ? <Text style={styles.caption}>{caption}</Text> : null}
      <View style={styles.opts}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              style={styles.opt}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.optText, active && styles.optTextOn]}>{o.label}</Text>
              <View style={[styles.ind, active && styles.indOn]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  caption: { color: theme.inkFaint, fontFamily: theme.mono, fontSize: 10, letterSpacing: 1.5 },
  opts: { flexDirection: 'row', gap: 12 },
  opt: { alignItems: 'center', gap: 5 },
  optText: { color: theme.inkFaint, fontFamily: theme.mono, fontSize: 12, letterSpacing: 0.5 },
  optTextOn: { color: theme.amber },
  ind: { height: 2, width: '100%', minWidth: 18, borderRadius: 2, backgroundColor: 'transparent' },
  indOn: { backgroundColor: theme.amber },
});
