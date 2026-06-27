// 表示用の整形ユーティリティ(Hermes 安全: Intl/toLocaleString に依存しない)。

function withCommas(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function fmtCost(n: number): string {
  const v = isFinite(n) ? n : 0;
  const neg = v < 0;
  const [int, dec] = Math.abs(v).toFixed(2).split('.');
  return `${neg ? '-' : ''}$${withCommas(int)}.${dec}`;
}

// グラフのY軸など、桁を詰めたいコスト表示。"$1.2k" / "$234"
export function fmtCostCompact(n: number): string {
  const v = isFinite(n) ? Math.abs(n) : 0;
  if (v >= 1000) return '$' + (v / 1000).toFixed(1) + 'k';
  return '$' + Math.round(v);
}

export function fmtTokens(n: number): string {
  const v = isFinite(n) ? n : 0;
  if (v >= 1e9) return (v / 1e9).toFixed(2) + 'B';
  if (v >= 1e6) return (v / 1e6).toFixed(2) + 'M';
  if (v >= 1e3) return (v / 1e3).toFixed(1) + 'k';
  return String(Math.round(v));
}

// "2026-05-09" -> "5/9" / week "2026-06-07" -> "6/7" / "2026-05" -> "2026/5"
export function fmtPeriodLabel(row: { date?: string; week?: string; month?: string }): string {
  if (row.date) {
    const p = row.date.split('-');
    return p.length === 3 ? `${Number(p[1])}/${Number(p[2])}` : row.date;
  }
  if (row.week) {
    const p = row.week.split('-');
    return p.length === 3 ? `${Number(p[1])}/${Number(p[2])}` : row.week;
  }
  if (row.month) {
    const p = row.month.split('-');
    return p.length === 2 ? `${p[0]}/${Number(p[1])}` : row.month;
  }
  return '';
}

// ISO 文字列 -> "HH:MM:SS"(取得時刻の表示用)
export function fmtTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (x: number) => String(x).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

// "claude-opus-4-8" -> "opus 4.8" / "claude-haiku-4-5-20251001" -> "haiku 4.5" / "claude-fable-5" -> "fable 5"
export function shortModel(name: string): string {
  const m = name.match(/(opus|sonnet|haiku|fable)-(\d+)(?:[-.](\d+))?/i);
  if (m) return m[3] ? `${m[1].toLowerCase()} ${m[2]}.${m[3]}` : `${m[1].toLowerCase()} ${m[2]}`;
  return name.replace(/^claude-/, '');
}
