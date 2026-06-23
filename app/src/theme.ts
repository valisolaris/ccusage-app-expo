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
};

// モデル別の色(積み上げ棒グラフと凡例・行内ドットで共有)。
// 既知モデルは固定色、未知モデルはフォールバックパレットを順番に割当てて安定させる。
const MODEL_KEY = /(opus|sonnet|haiku|fable)/i;
const KNOWN_COLORS: Record<string, string> = {
  opus: theme.amber, // コストの主役 = アンバー(燃料計)
  sonnet: theme.cyan, // データ = シアン
  haiku: '#7ee0a8', // グリーン
  fable: '#b79cf0', // バイオレット
};
const FALLBACK_PALETTE = ['#c98fb0', '#9bb3f0', '#e0c45f', '#7ad0c0', '#d08f7a', '#8fc7d0', '#d0b07a', '#a0d08f'];

// 与えたモデル名群(コスト降順など安定順で渡す)→ name→色 の Map。
// 返却の挿入順は引数の順を保つ(凡例・積み上げ順に流用)。一方で色そのものは
// modelName から決定的に割り当て、コスト順位の変動で同じモデルの色が動かないようにする。
export function buildModelColorMap(names: string[]): Map<string, string> {
  const uniq = [...new Set(names)];
  // 各既知ファミリの「アンカー」= ファミリ内で modelName 最大(=新しい版)を決定的に選ぶ。
  // 例: opus-4-7 と opus-4-8 があれば常に opus-4-8 が amber。コスト順には依存しない。
  const anchor = new Map<string, string>(); // fam -> 採用 modelName
  for (const name of uniq) {
    const fam = name.match(MODEL_KEY)?.[1].toLowerCase();
    if (fam && KNOWN_COLORS[fam] && (!anchor.has(fam) || name > anchor.get(fam)!)) {
      anchor.set(fam, name);
    }
  }
  const anchored = new Set(anchor.values());
  // フォールバック(未知 + 同一ファミリの非アンカー)は modelName 昇順で決定的に色を割当。
  const fbIndex = new Map(uniq.filter((n) => !anchored.has(n)).sort().map((n, i) => [n, i]));
  const map = new Map<string, string>();
  for (const name of uniq) {
    const fam = name.match(MODEL_KEY)?.[1].toLowerCase();
    if (fam && KNOWN_COLORS[fam] && anchor.get(fam) === name) {
      map.set(name, KNOWN_COLORS[fam]);
    } else {
      map.set(name, FALLBACK_PALETTE[(fbIndex.get(name) ?? 0) % FALLBACK_PALETTE.length]);
    }
  }
  return map;
}
