/** The bat as a body: it leans on a letter, rolls on its knob, winds up, swings, bounces off and falls back. Pure. */
import { clamp, lerp, smoothstep, stepSpring, type Rect, type Spring } from "../kit";

/** Half its thickness at `v` along it (0 = knob, 1 = the end), in bat lengths. The shader's profile, without the knob. */
export const batRadius = (v: number): number => (0.0192 + 0.0033 * smoothstep(0.2, 0.44, v) + 0.0405 * smoothstep(0.41, 0.8, v)) * Math.sqrt(Math.max(0, 1 - (Math.max(0, v - 0.938) / 0.062) ** 2.7));

export interface Lean {
  /** Where the knob stands. */
  pivot: { x: number; y: number };
  /** The letter's corner it touches. */
  touch: { x: number; y: number };
}
/**
 * Slides the bat up to the wordmark until it touches: leaning left by `lean` (radians), the letter column that is
 * tall and far right enough decides. `tops` = letter tops per column of the ink, in columns (null: the ink is a plain box).
 */
export function leanOn(ink: Rect, tops: Float32Array | null, floor: number, length: number, lean: number): Lean {
  const [t, c] = [Math.tan(lean), Math.cos(lean)];
  let best: Lean = { pivot: { x: -Infinity, y: floor }, touch: { x: ink.left + ink.width, y: ink.top } };
  const n = tops?.length ?? 1;
  const scale = tops ? ink.width / n : 1;
  for (let i = Math.floor(n * 0.6); i < n; i++) {
    const top = tops ? tops[i] * scale : 0;
    if (!Number.isFinite(top) || top >= ink.height) continue;
    const y = ink.top + top;
    // It only reaches so high: a taller letter is touched by its end.
    const up = clamp(floor - y, 0, length * c * 0.93);
    const x = ink.left + ((i + 1) / n) * ink.width;
    const px = x + up * t + (batRadius(up / c / length) * length) / c;
    if (px > best.pivot.x) best = { pivot: { x: px, y: floor }, touch: { x, y: floor - up } };
  }
  return Number.isFinite(best.pivot.x) ? best : { pivot: { x: ink.left + ink.width + length * t, y: floor }, touch: best.touch };
}

export type Phase = "leaning" | "windup" | "swing";
export interface Bat {
  phase: Phase;
  t: number;
  /** Where it leans, radians from upright; negative = to the left. */
  home: number;
  /** Angle now, and its speed. */
  a: number;
  v: number;
  /** Turn about its own length. */
  roll: Spring;
  /** The sting in the wood after a hit, 1 falling to 0. */
  sting: number;
  hits: number;
}
export const WINDUP = 0.46;
export const SWING = 0.12;
export const BACK = 0.72;
export const createBat = (home: number): Bat => ({ phase: "leaning", t: 0, home, a: home, v: 0, roll: { x: 0, v: 0 }, sting: 0, hits: 0 });

export function swing(b: Bat): boolean {
  if (b.phase !== "leaning" || b.a > b.home + 0.03) return false;
  Object.assign(b, { phase: "windup", t: 0, v: 0 });
  return true;
}

export function stepBat(b: Bat, dt: number): { moving: boolean; hit: boolean; tap: number } {
  let hit = false;
  let tap = 0;
  b.t += dt;
  if (b.phase === "windup") {
    // Back past upright, and it hangs there for a moment.
    b.a = lerp(b.home, BACK, smoothstep(0, 0.82, b.t / WINDUP));
    if (b.t >= WINDUP) Object.assign(b, { phase: "swing", t: 0 });
  } else if (b.phase === "swing") {
    b.a = lerp(BACK, b.home, clamp(b.t / SWING, 0, 1) ** 1.7);
    if (b.t >= SWING) {
      Object.assign(b, { phase: "leaning", t: 0, a: b.home, v: 1.5, sting: 1, hits: Math.min(3, b.hits + 1) });
      b.roll.v += 5;
      hit = true;
    }
  } else if (b.a > b.home || b.v > 0) {
    b.v += 17 * Math.sin(Math.min(b.a, -0.05) - 0.06) * dt;
    b.a += b.v * dt;
    if (b.a <= b.home) {
      b.a = b.home;
      tap = -b.v;
      b.v = b.v < -0.16 ? -b.v * 0.4 : 0;
    }
  }
  b.sting = Math.max(0, b.sting - dt * 2.6);
  stepSpring(b.roll, 0, dt, 0.5, 0.36);
  const rolling = Math.abs(b.roll.x) > 0.02 || Math.abs(b.roll.v) > 0.05;
  if (!rolling) b.roll = { x: 0, v: 0 };
  return { moving: b.phase !== "leaning" || b.a > b.home || b.v > 0 || b.sting > 0 || rolling, hit, tap };
}

/** A direction on the screen (y up) as the leaning bat sees it: the light stays put while the bat turns under it. */
export function lightOnBat([x, y, z]: readonly [number, number, number], a: number): [number, number, number] {
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];
}
