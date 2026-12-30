import { measure, wrap, writeRow, type Pen, type Stroke } from "./letters";

/** Our own lines (none from the show): what a movie site would make you write. */
export const LINES = [
  "I WILL NOT SKIP THE INTRO",
  "THIS BOARD IS NOT A BUTTON",
  "I WILL NOT RATE THINGS I HAVE NOT SEEN",
  "THE TRAILER BUTTON IS NOT A TOY",
  "I WILL NOT SPOIL THE ENDING",
  "ONE MORE EPISODE IS NOT A BEDTIME",
  "SCROLLING IS NOT EXERCISE",
  "A WATCHLIST IS NOT A PROMISE",
] as const;

export interface Row {
  strokes: Stroke[];
  /** Pen-down length, px. */
  length: number;
  /** Lengths at which a word ends (the chalk never stops after a lone letter). */
  words: number[];
  top: number;
  height: number;
}
export interface Slate {
  left: number;
  top: number;
  width: number;
  height: number;
}

const lengthOf = (s: Stroke): number => s.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - s[i - 1].x, p.y - s[i - 1].y) : 0), 0);

/** Fills the slate with one line over and over: as many rows as fit, wrapped on a small board. */
export function layRows(text: string, slate: Slate, rowsWanted: number, rng: () => number): Row[] {
  const pad = slate.height * 0.05;
  // The ledge's eraser stands in front of the lowest strip.
  const tall = slate.height * 0.905;
  const most = (tall / rowsWanted) * 0.75;
  const room = slate.width - pad * 3;
  // As few rows per sentence as keep the letters large.
  let parts = [text];
  let h = 0;
  for (let n = 1; n <= 3; n++) {
    const rows = wrap(text, n);
    h = Math.min(most, room / Math.max(...rows.map(measure)) / 1.03);
    parts = rows;
    if (h >= most * 0.72) break;
  }
  const count = Math.max(parts.length, Math.floor(rowsWanted / parts.length) * parts.length);
  const step = tall / count;
  // Like the real thing: the line is spread until it fills the board.
  const wide = Math.min(1.3, Math.max(1, room / (Math.max(...parts.map(measure)) * h * 1.03)));
  return Array.from({ length: count }, (_, i) => {
    const words = parts[i % parts.length].split(" ");
    const top = slate.top + pad * 0.7 + i * step + (step - h) * 0.45;
    const left = slate.left + pad * (1.3 + rng() * 0.6);
    const strokes: Stroke[] = [];
    const ends: number[] = [];
    let x = left;
    let length = 0;
    for (const [n, word] of words.entries()) {
      const ink = writeRow(word, x, top, h, wide, rng);
      strokes.push(...ink);
      length += ink.reduce((sum, s) => sum + lengthOf(s), 0);
      if (word.length > 1 || n === words.length - 1) ends.push(length);
      x += h * wide * (measure(word) + 0.42 + 0.12 * rng());
    }
    return { strokes, length, words: ends, top, height: h };
  });
}

/** Walks a row between two pen lengths: `line` gets each piece of chalk line. Returns where the tip is. */
export function trace(row: Row, from: number, to: number, line: (a: Pen, b: Pen) => void): Pen {
  let at = 0;
  let tip = row.strokes[0]?.[0] ?? { x: 0, y: 0 };
  for (const s of row.strokes) {
    for (let i = 1; i < s.length; i++) {
      const [a, b] = [s[i - 1], s[i]];
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1e-6;
      if (at + d > from) {
        const p = Math.max(0, (from - at) / d);
        const q = Math.min(1, (to - at) / d);
        const mix = (t: number): Pen => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        tip = mix(q);
        line(mix(p), tip);
        if (at + d >= to) return tip;
      }
      at += d;
    }
  }
  return tip;
}
