/** Dry lightning deep in the storm wall: a crooked forked channel in picture px, and the way it flickers. Pure. */
import { between, smoothstep, type Point } from "../kit";

/** Floats per piece of the channel: x, y, dx, dy, half width, strength. */
export const PIECE = 6;
export interface Bolt {
  at: number;
  /** Where the cloud lights up. */
  heart: Point;
  pieces: Float32Array;
  count: number;
  /** Return strokes: seconds after `at`, and how bright. */
  strokes: readonly (readonly [number, number])[];
  power: number;
}

function channel(rng: () => number, a: Point, b: Point, rough: number): Point[] {
  let path = [a, b];
  for (let level = 0; path.length < 40; level++) {
    const next: Point[] = [path[0]];
    for (let i = 1; i < path.length; i++) {
      const [p, q] = [path[i - 1], path[i]];
      const len = Math.hypot(q.x - p.x, q.y - p.y);
      const off = len * rough * between(rng, -1, 1) * (level < 2 ? 0.8 : 1);
      const k = between(rng, 0.38, 0.62);
      next.push({ x: p.x + (q.x - p.x) * k - ((q.y - p.y) / len) * off, y: p.y + (q.y - p.y) * k + ((q.x - p.x) / len) * off }, q);
    }
    path = next;
  }
  return path;
}

export function strike(rng: () => number, at: number, from: Point, to: Point, power: number): Bolt {
  const out: number[] = [];
  const lay = (path: readonly Point[], width: number, k: number, fade: number) => {
    for (let i = 1; i < path.length; i++) {
      const [p, q] = [path[i - 1], path[i]];
      const s = i / path.length;
      out.push(p.x, p.y, q.x - p.x, q.y - p.y, width * (1 - 0.5 * s), k * (1 - fade * s));
    }
  };
  const main = channel(rng, from, to, 0.24);
  lay(main, 1.5, 1, 0.35);
  for (let i = 0; i < 5; i++) {
    const root = main[Math.floor(main.length * between(rng, 0.12, 0.78))];
    const side = rng() < 0.5 ? -1 : 1;
    const long = Math.hypot(to.x - from.x, to.y - from.y) * between(rng, 0.14, 0.42);
    const lean = between(rng, 0.35, 1.15) * side;
    const fork = channel(rng, root, { x: root.x + Math.sin(lean) * long, y: root.y + Math.cos(lean) * long * 0.8 }, 0.27);
    lay(fork.filter((_, j) => long > 90 || j % 2 === 0), 0.8, 0.55, 0.95);
  }
  const strokes: [number, number][] = [[0, between(rng, 0.45, 0.7)], [between(rng, 0.07, 0.11), 1]];
  if (rng() < 0.75) strokes.push([between(rng, 0.2, 0.3), between(rng, 0.4, 0.8)]);
  if (rng() < 0.4) strokes.push([between(rng, 0.38, 0.52), between(rng, 0.25, 0.5)]);
  const mid = main[Math.floor(main.length * 0.35)];
  return { at, heart: mid, pieces: Float32Array.from(out), count: out.length / PIECE, strokes, power };
}

/** Seconds between two bolts at least: the whole picture lights up with each. */
export const BOLT_GAP = 1.15;

/** How bright it is `t` seconds after it struck: one flash that trembles as it dies, never dark in between. */
export function flicker(bolt: Bolt, t: number): number {
  if (t < 0) return 0;
  let k = 0;
  for (const [at, s] of bolt.strokes) if (t >= at) k = Math.max(k, s * Math.exp(-(t - at) * 13));
  const tail = smoothstep(0, 0.09, t) * Math.exp(-t * 3.4) * (1 - smoothstep(0.7, 1.1, t));
  return Math.max(tail, 0.72 * tail + 0.28 * k) * bolt.power;
}
export const boltDone = (t: number): boolean => t > BOLT_GAP;

/** Whether one more may strike at `at`. */
export const mayStrike = (bolts: readonly Bolt[], at: number): boolean => bolts.every((b) => Math.abs(b.at - at) >= BOLT_GAP);
