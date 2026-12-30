/** A small hand-drawn alphabet of our own (pen strokes, no font): for the bat's ink and the sign's brush. Pure. */
type Stroke = readonly (readonly [number, number])[];
/** Strokes in a box 1 high; `w` = width. `~` curves run through their points smoothly. y down. */
interface Glyph {
  w: number;
  lines: readonly Stroke[];
  curves?: readonly Stroke[];
}
const G: Record<string, Glyph> = {
  B: { w: 0.62, lines: [[[0.06, 0.02], [0.08, 1]]], curves: [[[0.04, 0.04], [0.42, 0.04], [0.52, 0.24], [0.38, 0.45], [0.1, 0.48]], [[0.1, 0.48], [0.48, 0.5], [0.6, 0.74], [0.44, 0.96], [0.05, 0.98]]] },
  C: { w: 0.62, lines: [], curves: [[[0.58, 0.18], [0.4, 0.02], [0.12, 0.2], [0.05, 0.55], [0.18, 0.9], [0.42, 0.98], [0.62, 0.82]]] },
  E: { w: 0.56, lines: [[[0.08, 0.02], [0.06, 0.99]], [[0.05, 0.03], [0.54, 0.01]], [[0.07, 0.49], [0.44, 0.47]], [[0.05, 0.98], [0.57, 0.95]]] },
  G: { w: 0.68, lines: [[[0.4, 0.56], [0.66, 0.55], [0.64, 0.96]]], curves: [[[0.62, 0.17], [0.42, 0.02], [0.14, 0.18], [0.05, 0.52], [0.16, 0.88], [0.4, 0.99], [0.64, 0.84]]] },
  H: { w: 0.62, lines: [[[0.07, 0.01], [0.06, 0.99]], [[0.57, 0], [0.58, 1]], [[0.06, 0.5], [0.58, 0.48]]] },
  I: { w: 0.16, lines: [[[0.08, 0.01], [0.07, 0.99]]] },
  M: { w: 0.8, lines: [[[0.05, 1], [0.1, 0.02], [0.39, 0.66], [0.7, 0], [0.76, 0.99]]] },
  N: { w: 0.64, lines: [[[0.07, 1], [0.07, 0.02], [0.57, 0.97], [0.58, 0]]] },
  O: { w: 0.68, lines: [], curves: [[[0.36, 0.01], [0.1, 0.2], [0.05, 0.55], [0.18, 0.91], [0.38, 0.99], [0.6, 0.82], [0.64, 0.45], [0.54, 0.12], [0.32, 0.02]]] },
  P: { w: 0.58, lines: [[[0.07, 0.02], [0.07, 1]]], curves: [[[0.05, 0.04], [0.42, 0.03], [0.55, 0.27], [0.42, 0.52], [0.08, 0.55]]] },
  R: { w: 0.62, lines: [[[0.07, 0.02], [0.07, 1]], [[0.26, 0.54], [0.6, 0.99]]], curves: [[[0.05, 0.04], [0.42, 0.03], [0.54, 0.26], [0.42, 0.5], [0.08, 0.53]]] },
  S: { w: 0.56, lines: [], curves: [[[0.52, 0.14], [0.32, 0.01], [0.09, 0.14], [0.13, 0.38], [0.42, 0.54], [0.54, 0.78], [0.32, 0.99], [0.04, 0.86]]] },
  T: { w: 0.6, lines: [[[0.01, 0.04], [0.6, 0.02]], [[0.31, 0.03], [0.3, 1]]] },
  U: { w: 0.62, lines: [], curves: [[[0.06, 0], [0.06, 0.62], [0.16, 0.94], [0.34, 0.99], [0.52, 0.9], [0.57, 0.6], [0.58, 0.01]]] },
  V: { w: 0.64, lines: [[[0.02, 0.01], [0.32, 0.99], [0.62, 0]]] },
  Y: { w: 0.62, lines: [[[0.02, 0.01], [0.31, 0.5], [0.6, 0]], [[0.31, 0.5], [0.3, 1]]] },
  "!": { w: 0.16, lines: [[[0.1, 0], [0.07, 0.7]], [[0.06, 0.93], [0.08, 0.99]]] },
  " ": { w: 0.34, lines: [] },
};

/** Width of `text` at height 1, letters `gap` apart. */
export const textWidth = (text: string, gap = 0.16): number => [...text].reduce((x, ch) => x + (G[ch]?.w ?? 0.4) + gap, -gap);

/** A smooth run through the points (Catmull-Rom). */
export function smoothRun(points: Stroke, steps = 7): [number, number][] {
  const at = (i: number) => points[Math.min(points.length - 1, Math.max(0, i))];
  const out: [number, number][] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const f = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      out.push([f(0), f(1)]);
    }
  }
  out.push([...at(points.length - 1)] as [number, number]);
  return out;
}

export interface PenRun {
  points: [number, number][];
}
/** The strokes of a line of text, from x = 0, 1 high, with a hand's unevenness: every letter a little off in place, size and tilt. */
export function writeLine(text: string, rng: () => number, wobble = 0.05, gap = 0.16): PenRun[] {
  const runs: PenRun[] = [];
  let x = 0;
  for (const ch of text) {
    const g = G[ch] ?? G[" "];
    const tilt = (rng() - 0.5) * wobble * 2.4;
    const size = 1 + (rng() - 0.5) * wobble * 2.2;
    const [ox, oy] = [(rng() - 0.5) * wobble, (rng() - 0.5) * wobble * 1.8];
    const put = ([px, py]: readonly [number, number]): [number, number] => {
      const [cx, cy] = [(px - g.w / 2) * size, (py - 0.5) * size];
      return [x + g.w / 2 + ox + cx - cy * tilt + (rng() - 0.5) * wobble * 0.35, 0.5 + oy + cy + cx * tilt + (rng() - 0.5) * wobble * 0.35];
    };
    for (const s of g.lines) runs.push({ points: s.map(put) });
    for (const s of g.curves ?? []) runs.push({ points: smoothRun(s.map(put)) });
    x += g.w + gap;
  }
  return runs;
}
