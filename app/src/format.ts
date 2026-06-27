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

// 期間ごとのキーを行ラベルへ。
// daily date / weekly week / session lastActivity ("YYYY-MM-DD") -> "M/D"
// monthly month ("YYYY-MM") -> "2026/5" / blocks blockStart(ISO) -> "M/D HH:00"
export function fmtPeriodLabel(row: {
  date?: string;
  week?: string;
  month?: string;
  lastActivity?: string;
  blockStart?: string;
}): string {
  const ymd = row.date ?? row.week ?? row.lastActivity; // いずれも "YYYY-MM-DD"
  if (ymd) {
    const p = ymd.split('-');
    // 日が "27T05:00:00Z" のような ISO 日時で来ても parseInt が数値部だけ拾う(6/NaN を防ぐ)。
    return p.length === 3 ? `${parseInt(p[1], 10)}/${parseInt(p[2], 10)}` : ymd;
  }
  if (row.month) {
    const p = row.month.split('-');
    return p.length === 2 ? `${p[0]}/${parseInt(p[1], 10)}` : row.month;
  }
  if (row.blockStart) {
    const { day, hour } = fmtBlockParts(row.blockStart);
    return day ? `${day} ${hour}` : '';
  }
  return '';
}

// blocks 開始(UTC ISO)をローカルの { 日付 "M/D", 時刻 "HH:00" } に分けて返す(行の2段表示用)。
export function fmtBlockParts(iso?: string): { day: string; hour: string } {
  if (!iso) return { day: '', hour: '' };
  const d = new Date(iso);
  if (isNaN(d.getTime())) return { day: '', hour: '' };
  return {
    day: `${d.getMonth() + 1}/${d.getDate()}`,
    hour: `${String(d.getHours()).padStart(2, '0')}:00`,
  };
}

// session 行の識別ヒント(同日に複数 session があっても判別できるように)。
// projectPath が有効ならその末尾フォルダ名、無効("Unknown Project"等)なら
// sessionId(パス区切りを '-' に置換した文字列)の末尾分節を拾う。最大18字に詰める。
export function sessionHint(row: { sessionId?: string; projectPath?: string }): string {
  const p = row.projectPath?.trim();
  let hint = '';
  if (p && p.toLowerCase() !== 'unknown project') {
    hint = p.split(/[\\/]/).filter(Boolean).pop() ?? '';
  }
  if (!hint) {
    const segs = (row.sessionId ?? '').split('-').filter(Boolean);
    hint = segs.length ? segs.slice(-2).join('-') : (row.sessionId ?? '');
  }
  return hint.length > 18 ? '…' + hint.slice(-17) : hint;
}

// 残り分 -> "4h 49m" / "49m"(active ブロックの残り時間表示)
export function fmtRemaining(min: number): string {
  const m = Math.max(0, Math.round(isFinite(min) ? min : 0));
  if (m >= 60) return `${Math.floor(m / 60)}h ${m % 60}m`;
  return `${m}m`;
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
