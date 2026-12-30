/** A schoolkid's capitals, one stroke at a time: our own hand, drawn as paths so a stick of chalk can write them. Pure. */
export interface Pen {
  x: number;
  y: number;
}
export type Stroke = Pen[];

/** Width, then strokes: flat x,y lists in letter heights (y 0 = top, 1 = baseline). "~" first = a curve through the points. */
type Glyph = readonly [number, ...(readonly (number | "~")[])[]];
const STEM = [0.04, 0, 0.05, 1] as const;
const GLYPHS: Record<string, Glyph> = {
  A: [0.6, [0, 1, 0.31, 0, 0.6, 1], [0.12, 0.64, 0.5, 0.6]],
  B: [0.54, STEM, ["~", 0.04, 0.03, 0.4, 0.07, 0.42, 0.36, 0.07, 0.48], ["~", 0.07, 0.48, 0.5, 0.55, 0.5, 0.9, 0.04, 1]],
  C: [0.56, ["~", 0.54, 0.16, 0.32, 0, 0.05, 0.28, 0.06, 0.74, 0.3, 1, 0.56, 0.86]],
  D: [0.58, STEM, ["~", 0.02, 0.02, 0.44, 0.13, 0.56, 0.5, 0.42, 0.88, 0.03, 1]],
  E: [0.5, [0.5, 0.02, 0.05, 0.04, 0.04, 0.98, 0.52, 0.95], [0.05, 0.5, 0.4, 0.47]],
  F: [0.48, [0.5, 0.01, 0.05, 0.04, 0.04, 1], [0.05, 0.5, 0.39, 0.47]],
  G: [0.6, ["~", 0.54, 0.17, 0.32, 0, 0.05, 0.28, 0.06, 0.76, 0.3, 1, 0.52, 0.9, 0.56, 0.6], [0.32, 0.6, 0.62, 0.58]],
  H: [0.56, STEM, [0.54, 0, 0.53, 1], [0.05, 0.53, 0.53, 0.48]],
  I: [0.1, [0.05, 0, 0.05, 1]],
  J: [0.44, ["~", 0.4, 0, 0.42, 0.4, 0.39, 0.82, 0.2, 1, 0.01, 0.82]],
  K: [0.54, STEM, [0.5, 0.02, 0.07, 0.55, 0.54, 1]],
  L: [0.46, [0.05, 0, 0.04, 0.98, 0.48, 0.95]],
  M: [0.74, [0.02, 1, 0.12, 0, 0.37, 0.7, 0.62, 0, 0.73, 1]],
  N: [0.56, [0.03, 1, 0.05, 0.01, 0.53, 0.98, 0.54, 0]],
  O: [0.6, ["~", 0.34, 0.01, 0.08, 0.2, 0.03, 0.6, 0.24, 0.99, 0.52, 0.8, 0.57, 0.36, 0.36, 0.02, 0.22, 0.05]],
  P: [0.5, STEM, ["~", 0.03, 0.03, 0.42, 0.07, 0.46, 0.4, 0.06, 0.56]],
  Q: [0.62, ["~", 0.34, 0.01, 0.08, 0.2, 0.03, 0.6, 0.24, 0.99, 0.52, 0.8, 0.57, 0.36, 0.36, 0.02, 0.22, 0.05], [0.36, 0.7, 0.64, 1.06]],
  R: [0.54, STEM, ["~", 0.03, 0.03, 0.42, 0.07, 0.44, 0.38, 0.07, 0.52], [0.2, 0.52, 0.55, 1]],
  S: [0.5, ["~", 0.48, 0.13, 0.28, 0, 0.06, 0.16, 0.14, 0.42, 0.4, 0.57, 0.48, 0.82, 0.25, 1, 0.01, 0.86]],
  T: [0.58, [0, 0.04, 0.58, 0], [0.3, 0.02, 0.28, 1]],
  U: [0.56, ["~", 0.04, 0, 0.03, 0.6, 0.16, 0.97, 0.42, 0.95, 0.53, 0.6, 0.54, 0]],
  V: [0.56, [0, 0, 0.28, 1, 0.57, 0]],
  W: [0.8, [0, 0, 0.2, 1, 0.4, 0.24, 0.59, 1, 0.8, 0]],
  X: [0.54, [0.02, 0, 0.54, 1], [0.54, 0, 0, 1]],
  Y: [0.54, [0.01, 0, 0.27, 0.48], [0.55, 0, 0.27, 0.5, 0.24, 1]],
  Z: [0.54, [0.03, 0.03, 0.52, 0.02, 0.02, 0.97, 0.56, 0.95]],
  ".": [0.1, [0.04, 0.93, 0.06, 0.99]],
  ",": [0.12, [0.08, 0.9, 0.02, 1.14]],
  "'": [0.08, [0.06, 0, 0.03, 0.22]],
};
const SPACE = 0.36;
const GAP = 0.17;

function curve(points: Pen[]): Stroke {
  const out: Stroke = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    for (let k = 1; k <= 5; k++) {
      const t = k / 5;
      const f = (p: number, q: number, r: number, s: number) => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3);
      out.push({ x: f(a.x, b.x, c.x, d.x), y: f(a.y, b.y, c.y, d.y) });
    }
  }
  return out;
}

/** The width of a text in letter heights. */
export function measure(text: string): number {
  let w = 0;
  for (const ch of text) w += ch === " " ? SPACE : (GLYPHS[ch]?.[0] ?? 0) + GAP;
  return Math.max(0, w - GAP);
}

/** Splits a text over `n` rows as evenly as its words allow. */
export function wrap(text: string, n: number): string[] {
  const words = text.split(" ");
  if (n <= 1 || words.length < n) return [text];
  let best = [text];
  let least = Infinity;
  for (let i = 1; i < words.length; i++) {
    const rows = [words.slice(0, i).join(" "), ...wrap(words.slice(i).join(" "), n - 1)];
    const widest = Math.max(...rows.map(measure));
    if (rows.length === n && widest < least) [best, least] = [rows, widest];
  }
  return best;
}

/** One row of writing at (x, y = top of the letters), letters `h` high and `wide` times their own width. No two letters come out the same; the row drifts a little. */
export function writeRow(text: string, x: number, y: number, h: number, wide: number, rng: () => number): Stroke[] {
  const strokes: Stroke[] = [];
  const climb = (rng() - 0.5) * 0.02;
  let at = 0;
  for (const ch of text) {
    const g = GLYPHS[ch];
    if (!g) {
      at += SPACE * (0.9 + 0.25 * rng());
      continue;
    }
    const [w, ...paths] = g;
    const size = 0.94 + 0.13 * rng();
    const lean = (rng() - 0.45) * 0.12;
    const drop = (rng() - 0.5) * 0.09 + at * climb;
    for (const path of paths) {
      const flat = path.filter((v): v is number => v !== "~");
      const pts: Pen[] = [];
      for (let i = 0; i < flat.length; i += 2) {
        const [u, v] = [flat[i] + (rng() - 0.5) * 0.05, flat[i + 1] + (rng() - 0.5) * 0.05];
        pts.push({ x: x + h * ((at + u * size) * wide + (1 - v) * lean), y: y + h * (1 - (1 - v) * size + drop) });
      }
      strokes.push(path[0] === "~" ? curve(pts) : pts);
    }
    at += (w + GAP) * (0.96 + 0.08 * rng());
  }
  return strokes;
}
