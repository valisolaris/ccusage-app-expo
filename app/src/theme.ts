import { Platform } from 'react-native';

// 数値・ラベルに使う等幅フォント(計器盤の質感を出す)。
export const mono = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
}) as string;

// 「消費メーター / コックピット計器盤」配色。
// 純黒を避けた深いインクネイビーに、コスト=アンバー(燃料計)、トークン=シアン(データ)の2軸。
export const theme = {
  bg: '#0b0e14',
  surface: '#10141d',
  surfaceAlt: '#151a25',
  line: '#212838',
  line2: '#2b3346',
  ink: '#e9edf6',
  inkDim: '#8b95a8',
  inkFaint: '#566074',
  amber: '#f5b14c',
  amberSoft: '#3a2e16',
  cyan: '#5fd3e0',
  cyanSoft: '#16303a',
  danger: '#f6786b',
  radius: 14,
  mono,

  // --- 後方互換(UsageChart.tsx が参照。Phase 2 で再整理する) ---
  card: '#10141d',
  border: '#212838',
  text: '#e9edf6',
  textDim: '#8b95a8',
  textFaint: '#566074',
  accent: '#f5b14c',
  accentSoft: '#3a2e16',
  cost: '#f5b14c',
};
