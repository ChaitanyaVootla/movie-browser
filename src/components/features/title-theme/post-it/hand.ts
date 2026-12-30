/**
 * A surgeon's quick hand: our own joined-up letters as pen paths, laid out on the note as one long
 * path with a clock. `t` (0..1) runs with the ink and the hops between strokes, so "how much is written"
 * is one number. Pure.
 */
import { createRng } from "../kit";

type P = readonly [number, number];
interface Glyph {
  w: number;
  /** One run of the pen: baseline y 0, small letters 0.5, tall ones 1. */
  m: readonly P[];
  /** Dots and crosses. */
  x?: readonly (readonly P[])[];
  /** Whether the pen comes in from the letter before / runs on into the next. */
  in?: boolean;
  out?: boolean;
}
const G: Record<string, Glyph> = {
  a: { w: 0.5, m: [[0.42, 0.42], [0.26, 0.5], [0.09, 0.38], [0.04, 0.16], [0.15, 0.01], [0.3, 0.1], [0.42, 0.46], [0.42, 0.14], [0.5, 0.02], [0.6, 0.12]], out: true },
  c: { w: 0.38, m: [[0.38, 0.38], [0.25, 0.5], [0.08, 0.36], [0.05, 0.14], [0.2, 0], [0.45, 0.13]], out: true },
  d: { w: 0.54, m: [[0.42, 0.38], [0.26, 0.5], [0.08, 0.36], [0.05, 0.14], [0.17, 0], [0.34, 0.12], [0.46, 0.6], [0.52, 1.04], [0.46, 0.5], [0.47, 0.08], [0.56, 0.02], [0.65, 0.12]], out: true },
  e: { w: 0.36, m: [[0, 0.12], [0.2, 0.22], [0.35, 0.4], [0.23, 0.51], [0.08, 0.34], [0.07, 0.12], [0.2, 0], [0.42, 0.13]], in: true, out: true },
  f: { w: 0.32, m: [[0.38, 0.94], [0.26, 1.04], [0.16, 0.84], [0.12, 0.3], [0.08, -0.1]], x: [[[-0.03, 0.46], [0.34, 0.54]]] },
  g: { w: 0.5, m: [[0.42, 0.4], [0.26, 0.5], [0.08, 0.38], [0.05, 0.16], [0.18, 0.02], [0.34, 0.14], [0.43, 0.46], [0.39, -0.12], [0.24, -0.42], [0.06, -0.34], [0.24, -0.1], [0.58, 0.12]], out: true },
  h: { w: 0.48, m: [[0.12, 1.06], [0.07, 0.5], [0.03, 0], [0.1, 0.3], [0.24, 0.5], [0.36, 0.4], [0.36, 0.1], [0.46, 0], [0.57, 0.12]], out: true },
  i: { w: 0.2, m: [[0, 0.2], [0.08, 0.5], [0.05, 0.14], [0.13, 0], [0.26, 0.12]], x: [[[0.13, 0.74], [0.17, 0.78]]], in: true, out: true },
  k: { w: 0.44, m: [[0.12, 1.06], [0.06, 0.45], [0.02, 0]], x: [[[0.38, 0.5], [0.08, 0.22], [0.2, 0.22], [0.42, -0.02], [0.5, 0.06]]] },
  l: { w: 0.22, m: [[0, 0.12], [0.17, 0.62], [0.21, 1], [0.12, 1.03], [0.07, 0.6], [0.08, 0.1], [0.18, 0], [0.31, 0.12]], in: true, out: true },
  m: { w: 0.72, m: [[0, 0.3], [0.06, 0.48], [0.03, 0], [0.12, 0.34], [0.24, 0.5], [0.32, 0.38], [0.3, 0], [0.38, 0.32], [0.5, 0.5], [0.6, 0.38], [0.6, 0.08], [0.7, 0], [0.81, 0.12]], in: true, out: true },
  n: { w: 0.48, m: [[0, 0.3], [0.06, 0.48], [0.03, 0], [0.12, 0.32], [0.26, 0.5], [0.37, 0.4], [0.37, 0.08], [0.46, 0], [0.57, 0.12]], in: true, out: true },
  o: { w: 0.44, m: [[0.28, 0.5], [0.08, 0.38], [0.05, 0.14], [0.18, 0], [0.36, 0.1], [0.42, 0.32], [0.3, 0.5], [0.25, 0.43], [0.5, 0.42]], out: true },
  r: { w: 0.32, m: [[0, 0.3], [0.06, 0.5], [0.03, 0], [0.1, 0.3], [0.21, 0.48], [0.38, 0.45]], in: true },
  s: { w: 0.32, m: [[0.34, 0.42], [0.19, 0.51], [0.06, 0.4], [0.16, 0.27], [0.3, 0.15], [0.2, 0], [0.01, 0.06]] },
  t: { w: 0.28, m: [[0, 0.2], [0.15, 0.84], [0.1, 0.3], [0.13, 0.03], [0.24, 0.01], [0.36, 0.12]], x: [[[-0.05, 0.56], [0.34, 0.64]]], in: true, out: true },
  u: { w: 0.5, m: [[0, 0.3], [0.05, 0.48], [0.05, 0.14], [0.16, 0], [0.32, 0.12], [0.41, 0.48], [0.4, 0.12], [0.5, 0], [0.59, 0.12]], in: true, out: true },
  v: { w: 0.4, m: [[0, 0.42], [0.06, 0.48], [0.18, 0], [0.34, 0.46], [0.47, 0.44]], in: true, out: true },
  w: { w: 0.6, m: [[0, 0.42], [0.05, 0.48], [0.14, 0.02], [0.28, 0.4], [0.4, 0.02], [0.56, 0.46], [0.67, 0.44]], in: true, out: true },
  y: { w: 0.48, m: [[0, 0.3], [0.05, 0.48], [0.08, 0.16], [0.2, 0.08], [0.36, 0.24], [0.42, 0.48], [0.35, -0.08], [0.2, -0.42], [0.03, -0.32], [0.22, -0.08], [0.56, 0.12]], in: true, out: true },
  ",": { w: 0.16, m: [[0.09, 0.05], [0.08, -0.06], [0, -0.17]] },
  ".": { w: 0.16, m: [[0.06, 0.01], [0.09, 0.035]] },
};
/** Two signatures nobody could read. */
const SIGN: readonly (readonly (readonly P[])[])[] = [
  [[[0, 0.02], [0.1, 0.94], [0.26, 0.22], [0.42, 1], [0.5, 0.05], [0.62, 0.36], [0.7, 0.06], [0.84, 0.32], [0.96, 0.08], [1.16, 0.28], [1.4, 0.1], [2, 0.24]]],
  [[[0.18, 0.96], [0.1, 0.02]], [[-0.02, 0.86], [0.42, 0.94], [0.66, 0.5], [0.4, 0.06], [0.04, 0.02], [0.5, 0.04], [0.82, 0.52], [0.86, 0.1], [1.04, 0.4], [1.12, 0.06], [1.36, 0.34], [1.5, 0.08], [2.1, 0.4], [1.3, -0.16]]],
];
const GAP = 0.05;
const SPACE = 0.32;
const CAP = 0.112;
const LEFT = 0.085;

/** Our own vows. The last line of a note is the one a click writes, just before the names. */
export const NOTES: readonly (readonly string[])[] = [
  ["stay, even mad.", "fight fair.", "old, grey, still us.", "in any weather."],
  ["share the coffee.", "wake me. always.", "say it out loud.", "still choosing you."],
];
/** Baselines of the four lines and the names, shares of the note from the top. */
const ROWS = [0.2, 0.345, 0.49, 0.635] as const;

export interface PenPoint {
  /** Place on the note, 0..1, v down. */
  u: number;
  v: number;
  t: number;
  /** False on the hop that brought the pen here. */
  down: boolean;
}
export interface Script {
  path: PenPoint[];
  /** The clock when each line, then each name, begins and ends. */
  parts: { from: number; to: number }[];
}
const spline = (pts: readonly P[], steps: number): P[] => {
  const out: P[] = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
    for (let k = 1; k <= steps; k++) {
      const s = k / steps;
      const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * s + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * s * s + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * s * s * s);
      out.push([f(0), f(1)]);
    }
  }
  return out;
};
export const canWrite = (text: string): boolean => [...text].every((c) => c === " " || c in G);

/** One line as pen strokes in capital heights, and its width. */
export function writeLine(text: string, seed: number, slant = 0.2): { strokes: P[][]; width: number } {
  const rng = createRng(seed);
  const strokes: P[][] = [];
  let x = 0;
  let drift = 0;
  let run: P[] = [];
  let later: P[][] = [];
  const close = () => {
    if (run.length) strokes.push(spline(run, 5));
    run = [];
  };
  const wordEnd = () => {
    close();
    for (const s of later) strokes.push(spline(s, 4));
    later = [];
  };
  let joined = false;
  for (const ch of text) {
    const g = G[ch];
    if (!g) {
      wordEnd();
      joined = false;
      x += SPACE + rng() * 0.08;
      continue;
    }
    drift = drift * 0.75 + (rng() - 0.5) * 0.075;
    const grow = 0.88 + rng() * 0.24;
    const put = ([px, py]: P): P => {
      const y = py * grow + drift + (rng() - 0.5) * 0.036;
      return [x + px * grow + y * slant + (rng() - 0.5) * 0.036, y];
    };
    const pts = g.m.map(put);
    if (joined && g.in) run.push(...pts.slice(1));
    else {
      close();
      run = pts;
    }
    for (const s of g.x ?? []) later.push(s.map(put));
    joined = Boolean(g.out);
    if (!g.out) close();
    x += g.w * grow + GAP + (rng() - 0.5) * 0.03;
  }
  wordEnd();
  return { strokes, width: Math.max(0, x - GAP) };
}

/** Lays a whole note out: its lines, then the two names. */
export function layoutNote(lines: readonly string[], seed: number): Script {
  const rng = createRng(seed);
  const rows: { strokes: P[][] }[] = lines.map((line, i) => {
    const w = writeLine(line, seed * 7 + i);
    const cap = Math.min(CAP, (0.99 - LEFT * 2) / Math.max(1, w.width));
    const tilt = -0.028 + rng() * 0.02;
    const left = LEFT + rng() * 0.035;
    return { strokes: w.strokes.map((s) => s.map(([x, y]): P => [left + x * cap, ROWS[i] - y * cap + x * cap * tilt])) };
  });
  SIGN.forEach((name, i) => {
    const cap = i ? 0.135 : 0.125;
    const [left, base] = i ? [0.55, 0.9] : [0.1, 0.875];
    rows.push({ strokes: name.map((s) => spline(s, 6).map(([x, y]): P => [left + (x * 0.92 + y * 0.12) * cap * (i ? 1.25 : 1.4), base - y * cap - x * cap * 0.05])) });
  });
  const path: PenPoint[] = [];
  const parts: Script["parts"] = [];
  let clock = 0;
  let last: P | null = null;
  for (const row of rows) {
    const from = clock;
    for (const s of row.strokes) {
      const hop: number = last ? Math.hypot(s[0][0] - last[0], s[0][1] - last[1]) * 0.35 + 0.012 : 0;
      clock += hop;
      path.push({ u: s[0][0], v: s[0][1], t: clock, down: false });
      for (let i = 1; i < s.length; i++) {
        clock += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]) + 0.0012;
        path.push({ u: s[i][0], v: s[i][1], t: clock, down: true });
      }
      last = s[s.length - 1];
    }
    parts.push({ from, to: clock });
  }
  for (const p of path) p.t /= clock;
  for (const p of parts) {
    p.from /= clock;
    p.to /= clock;
  }
  return { path, parts };
}

/** Where the pen is at clock `t`: on the paper, or `up` (0..1) over it during a hop. */
export function penAt(script: Script, t: number): { u: number; v: number; up: number } {
  const { path } = script;
  let lo = 0;
  let hi = path.length - 1;
  if (t <= path[0].t) return { u: path[0].u, v: path[0].v, up: 0 };
  if (t >= path[hi].t) return { u: path[hi].u, v: path[hi].v, up: 0 };
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (path[mid].t <= t) lo = mid;
    else hi = mid;
  }
  const [a, b] = [path[lo], path[hi]];
  const k = (t - a.t) / Math.max(1e-6, b.t - a.t);
  return { u: a.u + (b.u - a.u) * k, v: a.v + (b.v - a.v) * k, up: b.down ? 0 : Math.sin(k * Math.PI) };
}
