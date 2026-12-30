/** One candle flame: it leans with the air, stretches, gutters, goes out and leaves an ember. Pure. */
import { clamp, stepSpring, type Spring } from "../kit";

export interface Flame {
  burning: boolean;
  /** 0..1, follows `burning`. */
  lit: number;
  lean: Spring;
  tall: Spring;
  /** The glow left on the wick. */
  ember: number;
  seed: number;
}

export const createFlame = (seed: number, burning: boolean): Flame => ({ burning, lit: burning ? 1 : 0, lean: { x: 0, v: 0 }, tall: { x: burning ? 1 : 0.2, v: 0 }, ember: 0, seed });

/** Slow uneven restlessness, about -1..1. */
export const waver = (t: number, seed: number): number => 0.5 * Math.sin(t * 1.7 + seed * 5.1) + 0.3 * Math.sin(t * 4.3 + seed * 11.7) + 0.2 * Math.sin(t * 9.1 + seed * 3.3);

/** `wind`: the air past the wick, 1 = as much as a flame can take. */
export function stepFlame(f: Flame, wind: number, dt: number, time: number): void {
  const hard = Math.min(1.4, Math.abs(wind));
  stepSpring(f.lean, clamp(wind * 1.0 + waver(time, f.seed) * 0.075, -1, 1), dt, 3.1, 0.36);
  // In a gust it is pressed down and flutters; when that passes it shoots up once.
  const flutter = hard * 0.2 * Math.sin(time * 27 + f.seed * 40) * Math.sin(time * 11.3 + f.seed);
  stepSpring(f.tall, f.burning ? clamp(1 + 0.09 * waver(time * 0.7 + 9, f.seed) - 0.4 * hard + flutter, 0.32, 1.35) : 0.15, dt, 2.6, 0.42);
  f.lit += ((f.burning ? 1 : 0) - f.lit) * (1 - Math.exp(-dt * (f.burning ? 5.5 : 13)));
  if (f.lit < 0.004 && !f.burning) f.lit = 0;
  f.ember = f.burning ? Math.max(0, f.ember - dt * 3) : Math.max(0, f.ember - dt * 0.42);
}

/** How much light it gives now. */
export const glowOf = (f: Flame): number => (f.lit <= 0 ? 0 : f.lit * clamp(0.42 + 0.58 * f.tall.x, 0.3, 1.2));

export function snuff(f: Flame): boolean {
  if (!f.burning) return false;
  f.burning = false;
  f.ember = 1;
  return true;
}

export function light(f: Flame): boolean {
  if (f.burning) return false;
  f.burning = true;
  f.lit = Math.max(f.lit, 0.12);
  f.tall = { x: 0.25, v: 3.2 };
  return true;
}
