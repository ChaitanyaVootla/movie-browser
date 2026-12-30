/**
 * Heavy, uneven flight. The wings push only on the way down, so the body climbs on every stroke and sinks between two;
 * it hangs under them and swings. No two beats are alike, and now and then one is missed. Pure.
 */
import { clamp, type Rng } from "../kit";
import { add, dot, len, mul, norm, type V3 } from "./vec";

export interface Beat {
  /** Place in the stroke: 0 = wings up, DOWN = wings down, 1 = up again. */
  u: number;
  /** Strokes per second and how wide, this time. */
  rate: number;
  wide: number;
  /** Seconds the wings are held up (a missed beat). */
  hold: number;
  since: number;
  /** Where the push points: follows the wish with a lag (the body has to lean first). */
  push: V3;
  /** A knock from the air at every stroke. */
  gust: V3;
  effort: number;
}
/** Share of a stroke that goes down. */
export const DOWN = 0.45;
/** Gravity in moth lengths. */
export const FALL = 22;

export const newBeat = (): Beat => ({ u: 0, rate: 6, wide: 1, hold: 0, since: 0, push: [0, 1, 0], gust: [0, 0, 0], effort: 1 });

/** Wing height over a stroke: 1 up, -1 down; quicker down than up. */
export const stroke = (u: number): number => (u < DOWN ? Math.cos((Math.PI * u) / DOWN) : -Math.cos((Math.PI * (u - DOWN)) / (1 - DOWN)));
/** The push over a stroke; its mean is 1. */
export const thrust = (u: number): number => (u < DOWN ? 0.12 + (0.88 * Math.PI * Math.sin((Math.PI * u) / DOWN)) / (2 * DOWN) : 0.12);

export interface Flyer {
  at: V3;
  v: V3;
}

/** One step towards `to`; `pull` and `brake` say how hard it steers. */
export function stepFlight(m: Flyer, b: Beat, to: V3, size: number, dt: number, rng: Rng, pull = 15, brake = 4.7): void {
  const g = FALL * size;
  let left = dt;
  while (left > 1e-6) {
    const h = Math.min(left, 1 / 120);
    left -= h;
    let force = 0.05;
    if (b.hold > 0) b.hold -= h;
    else {
      b.u += b.rate * h;
      force = thrust(b.u);
      if (b.u >= 1) {
        b.u -= 1;
        b.since++;
        b.rate = clamp(4.9 + 1.5 * (b.effort - 1), 4.4, 6.6) * (0.9 + 0.2 * rng());
        b.wide = clamp(0.92 + 0.35 * (b.effort - 1), 0.75, 1.2) * (0.9 + 0.2 * rng());
        const k = 5.5 * size;
        b.gust = [(rng() - 0.5) * k, (rng() - 0.5) * k * 0.7, (rng() - 0.5) * k];
        if (b.since > 4 && rng() < 0.2) {
          b.since = 0;
          b.hold = 0.05 + 0.05 * rng();
        }
      }
    }
    const wish: V3 = [0, 1, 2].map((i) => (to[i] - m.at[i]) * pull - m.v[i] * brake + b.gust[i]) as V3;
    wish[1] += g;
    const need = clamp(len(wish) / g, 0.35, 1.9);
    b.effort += (need - b.effort) * (1 - Math.exp(-h * 9));
    const way = norm([wish[0], Math.max(wish[1], g * 0.35), wish[2]]);
    b.push = norm(add(b.push, add(way, b.push, -1), 1 - Math.exp(-h * 11)));
    const a = add(mul(b.push, g * b.effort * force * (dot(way, b.push) > 0 ? 1 : 0.5)), [0, -g, 0]);
    // Broad wings: the air holds them.
    const slow = Math.exp(-h * 0.9);
    m.v = [(m.v[0] + a[0] * h) * slow, (m.v[1] + a[1] * h) * slow, (m.v[2] + a[2] * h) * slow];
    m.at = add(m.at, m.v, h);
  }
}

/** A way through the points as a dense line (Catmull-Rom). */
export function wayThrough(points: readonly V3[], n = 12): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)) as V3);
    }
  }
  out.push([...points[points.length - 1]]);
  return out;
}
