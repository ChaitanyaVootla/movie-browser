/** Where the threads grow (pure): chains of short pieces, thick at their root. Px on the hero. */
import type { Point } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";

export interface Thread {
  a: Point;
  b: Point;
  /** Half its width at a and at b. */
  wa: number;
  wb: number;
  /** How far a signal has come when it gets to a. */
  from: number;
  seed: number;
}

const longOf = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

/** One thread from here to there in `parts` pieces, a little out of the straight. */
export function threadTo(a: Point, b: Point, parts: number, wide: readonly [number, number], from: number, rng: Rng): Thread[] {
  const long = Math.max(1, longOf(a, b));
  const [nx, ny] = [-(b.y - a.y) / long, (b.x - a.x) / long];
  const [swing, turn] = [between(rng, 0.06, 0.13) * long * (rng() < 0.5 ? -1 : 1), between(rng, 0.75, 1.5)];
  const at = (v: number): Point => {
    const off = swing * Math.sin(Math.PI * v * turn) * (1 - v ** 4);
    return { x: a.x + (b.x - a.x) * v + nx * off, y: a.y + (b.y - a.y) * v + ny * off };
  };
  let way = from;
  return Array.from({ length: parts }, (_, i) => {
    const [p, q] = [at(i / parts), at((i + 1) / parts)];
    // Thick only at the root.
    const w = (v: number) => wide[1] + (wide[0] - wide[1]) * (1 - v) ** 3;
    const piece = { a: p, b: q, wa: w(i / parts), wb: w((i + 1) / parts), from: way, seed: rng() * 90 };
    way += longOf(p, q);
    return piece;
  });
}

/** Arms of a cell that end free: each one bends, and forks once. */
export function armsOf(at: Point, size: number, angles: readonly number[], reach: number, k: number, from: number, rng: Rng): Thread[] {
  return angles.flatMap((start) => {
    let angle = start;
    let [p, way] = [at, from];
    const pieces: Thread[] = [];
    const lead = between(rng, 0.8, 1.2) * reach;
    const widths = [size * 0.42, 1.5 * k, 0.9 * k, 0.5 * k];
    const step = (long: number, wa: number, wb: number) => {
      const q = { x: p.x + Math.cos(angle) * long, y: p.y + Math.sin(angle) * long };
      pieces.push({ a: p, b: q, wa, wb, from: way, seed: rng() * 90 });
      way += long;
      return q;
    };
    const parts = 2;
    for (let i = 0; i < parts; i++) {
      p = step(lead * (i ? 0.52 : 0.48), widths[i], widths[i + 1]);
      angle += between(rng, -0.45, 0.45);
    }
    // The fork, from the middle.
    p = pieces[0].b;
    way = pieces[0].from + lead * 0.48;
    angle = start + (rng() < 0.5 ? -1 : 1) * between(rng, 0.5, 0.85);
    step(lead * between(rng, 0.3, 0.5), widths[1] * 0.8, widths[3]);
    return pieces;
  });
}

/** The part of a thread that has grown; `thick` thins it out at the end of its life. */
export function grown(t: Thread, share: number, thick = 1): Thread {
  const v = Math.min(1, Math.max(0, share));
  return { ...t, b: { x: t.a.x + (t.b.x - t.a.x) * v, y: t.a.y + (t.b.y - t.a.y) * v }, wa: t.wa * thick, wb: (t.wa + (t.wb - t.wa) * v) * thick };
}
