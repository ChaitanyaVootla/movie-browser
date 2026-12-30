/** The third go: the dark was full of them. Dozens open their wings in a wave, pale rings light up, and go out one after the other. Pure. */
import { clamp, smoothstep, type Rng } from "../kit";
import { flatWing, setWing, wingFrame } from "./pose";
import { MAX_WINGS } from "./stage";
import { place, type V3 } from "./vec";
import { axesFrom } from "./moth";

export interface Spot {
  x: number;
  y: number;
  z: number;
  size: number;
  turn: number;
}
interface One extends Spot {
  /** Seconds: when it opens, when it goes out. */
  open: number;
  out: number;
  /** How bright. */
  k: number;
}
export interface Wave {
  t: number;
  long: number;
  all: One[];
}

export function newWave(spots: readonly Spot[], from: V3, size: number, rng: Rng): Wave {
  const near = spots.filter((s) => Math.hypot(s.x - from[0], -s.y - from[1]) > 1.05 * size + s.size * 0.6).slice(0, Math.floor(MAX_WINGS / 4) - 2);
  const order = near.map((_, i) => i).sort(() => rng() - 0.5);
  let last = 0;
  const all = near.map((s, i): One => {
    const open = 0.42 + Math.hypot(s.x - from[0], -s.y - from[1]) / (5.2 * size) + 0.07 * rng();
    last = Math.max(last, open);
    return { ...s, open, out: order[i], k: 0.75 + 0.25 * rng() };
  });
  // They go out slowly at first, then faster, and a last one is left for a moment.
  const n = Math.max(1, all.length - 1);
  for (const o of all) o.out = last + 0.75 + 1.5 * (o.out / n) ** 0.75 + (o.out === n ? 0.45 : 0);
  return { t: 0, long: last + 3.2, all };
}

/** Writes their wings; returns how many rows. */
export function drawWave(w: Wave, out: Float32Array): number {
  let row = 0;
  for (const o of w.all) {
    const up = w.t - o.open;
    const there = smoothstep(-0.4, 0, up) * (1 - smoothstep(o.out + 0.12, o.out + 0.5, w.t));
    if (there <= 0) continue;
    const b = clamp(up / 0.34, 0, 1);
    // Quick open with a little too much, then rest.
    const wide = up <= 0 ? 0 : 1 - Math.exp(-5 * b) * Math.cos(b * 5.5) * (1 - b);
    const lit = smoothstep(0.02, 0.2, up) * (1 - smoothstep(o.out, o.out + 0.13, w.t)) * o.k;
    const shut = smoothstep(o.out, o.out + 0.3, w.t);
    const axes = axesFrom(Math.PI / 2 + o.turn, 1.2, 0, 0);
    const at: V3 = [o.x, -o.y, o.z];
    const wing = flatWing();
    for (const kind of [1, 0] as const) for (const side of [-1, 1] as const) {
      const open = wide * (1 - shut);
      wing.lift = 0.1 + 0.5 * (1 - wide) * (kind ? 0.6 : 1);
      wing.sweep = kind ? 0.45 - 0.45 * open : -0.3 + 0.95 * open;
      wing.bend = -0.1;
      setWing(out, row++, kind, side, place(at, axes, [0.02 * side, 0, kind ? -0.045 : 0.045], o.size), wingFrame(axes, side, wing), o.size, wing, { light: 0.05 + 0.1 * lit, glow: lit * 1.15, alpha: there, fill: 1, folds: 0 }, false);
    }
  }
  return row;
}
