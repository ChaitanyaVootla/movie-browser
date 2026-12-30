/**
 * How a rose is built: petals set round the axis by the golden angle, the heart wrapped tight, each ring further out
 * wider, more open and more rolled back at the rim. Lengths are shares of the flower's size. `centre` is the same curve as
 * in petal.glsl.ts, so that a petal that lets go starts exactly where it was.
 */
import { clamp, lerp, smoothstep } from "../kit";
import type { Vec3 } from "./turn";

export interface Petal {
  /** Direction round the axis. */
  azimuth: number;
  /** Where it is seated: distance from the axis, height. */
  seat: number;
  rise: number;
  length: number;
  /** Half its width. */
  width: number;
  /** Lean from the axis when open and in the bud. */
  open: number;
  bud: number;
  /** How bowl-like it is along its length. */
  cup: number;
  /** How far the rim rolls back, and the sides. */
  roll: number;
  side: number;
  /** Radius it is bent to across. */
  round: number;
  seed: number;
  ruffle: number;
  tint: number;
  /** 0 the heart, 1 the outermost. */
  order: number;
  /** 0 a petal, 1 one of the five green leaves under it. */
  kind: number;
}

const GOLDEN = 2.39996;

export function petalsOf(count: number, rng: () => number): Petal[] {
  const out: Petal[] = [];
  for (let i = 0; i < count; i++) {
    const f = i / (count - 1);
    const j = () => rng() * 2 - 1;
    const outer = smoothstep(0.55, 1, f);
    out.push({
      azimuth: i * GOLDEN + 0.16 * j(),
      seat: 0.015 + 0.11 * f,
      rise: 0.12 * (1 - f),
      length: lerp(0.56, 0.98, Math.pow(f, 0.62)) * (1 + 0.05 * j()),
      width: lerp(0.27, 0.82, Math.pow(f, 0.7)) * (1 + 0.07 * j()),
      open: lerp(0.04, 1.6, Math.pow(f, 1.3)) + 0.07 * j() * (0.3 + f),
      bud: lerp(0.02, 0.2, f),
      cup: lerp(0.12, 0.62, Math.sin(Math.PI * Math.min(1, f * 1.05) * 0.75)) * (1 - 0.35 * outer),
      roll: lerp(0.35, 1.9, smoothstep(0.05, 0.75, f)) * (1 + 0.4 * j()),
      side: lerp(0.02, 0.17, smoothstep(0.2, 0.9, f)) * (1 + 0.4 * j()),
      round: lerp(0.105, 0.86, Math.pow(f, 1.05)),
      seed: rng(),
      ruffle: lerp(0.012, 0.05, f) * (1 + 0.5 * j()),
      tint: j(),
      order: f,
      kind: 0,
    });
  }
  for (let k = 0; k < 5; k++) {
    out.push({ azimuth: (k * Math.PI * 2) / 5 + 0.3, seat: 0.1, rise: -0.03, length: 0.62 + 0.12 * rng(), width: 0.105, open: 2.25 + 0.3 * rng(), bud: 0.24, cup: 0.1, roll: 0.5, side: -0.02, round: 0.2, seed: rng(), ruffle: 0.012, tint: rng() * 2 - 1, order: 1, kind: 1 });
  }
  return out;
}

/** How far this petal is open when the flower is at `open` (0 bud, 1 full, a little more: past its best). The outer ones go first. */
export const openOf = (order: number, open: number): number => clamp(open * 1.7 - 0.7 * (1 - order), 0, 1.15);

const STEPS = 10;
/** The lean of a petal at the share `b` of its length. */
export function leanAt(p: Petal, o: number, b: number): number {
  const rim = smoothstep(0.6, 1, b);
  return lerp(p.bud, p.open, o) + p.cup * lerp(0.75, 1, o) * (1 - 2 * b) + p.roll * Math.pow(rim, 1.3) * Math.max(0, o * 1.15 - 0.15) - (1 - Math.min(1, o)) * 0.55 * smoothstep(0.45, 1, b);
}

/** The lean of a loose petal as a whole: which way its hollow looks. */
export const meanLean = (p: Petal, o: number): number => leanAt(p, o, 0.5);

/** The middle line of a petal in the flower's own space, before the scale: at `b` along it. */
export function centre(p: Petal, o: number, b: number): Vec3 {
  let r = p.seat;
  let h = p.rise;
  const step = (p.length * b) / STEPS;
  for (let i = 0; i < STEPS; i++) {
    const a = leanAt(p, o, ((i + 0.5) / STEPS) * b);
    r += Math.sin(a) * step;
    h += Math.cos(a) * step;
  }
  return [r * Math.sin(p.azimuth), h, r * Math.cos(p.azimuth)];
}
