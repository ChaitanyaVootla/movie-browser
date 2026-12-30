/** How the player hangs in zero gravity: lazy springs, rare drifts, and the change of song. Pure. x, y in body heights; angles in radians. */
import { clamp, stepSpring, type Spring } from "../kit";

const AXES = ["x", "y", "yaw", "pitch", "roll"] as const;
type Axis = (typeof AXES)[number];
export type Pose = Record<Axis, Spring>;

/** The pose it comes home to: turned a little to the light, tipped back. */
export const HOME: Record<Axis, number> = { x: 0, y: 0, yaw: 0.32, pitch: 0.12, roll: 0.13 };
/** How far a drift may wander from home. */
const WANDER: Record<Axis, number> = { x: 0.045, y: 0.05, yaw: 0.13, pitch: 0.122, roll: 0.1 };

export interface Float {
  pose: Pose;
  target: Record<Axis, number>;
}
export const createFloat = (): Float => ({
  pose: { x: { x: HOME.x, v: 0 }, y: { x: HOME.y, v: 0 }, yaw: { x: HOME.yaw, v: 0 }, pitch: { x: HOME.pitch, v: 0 }, roll: { x: HOME.roll, v: 0 } },
  target: { ...HOME },
});

/** A new place to hang. */
export function drift(f: Float, rng: () => number): void {
  for (const a of AXES) f.target[a] = HOME[a] + (rng() * 2 - 1) * WANDER[a];
}

/** A hand passing at (dx, dy) = body centre minus pointer, in body heights: it turns and bobs away. Never far to the left, where the title is. */
export function nudge(f: Float, dx: number, dy: number, near: number, speed: number): void {
  const push = near * clamp(speed, 0.2, 2.5);
  const away = dx >= 0 ? 1 : -0.25;
  f.pose.x.v = clamp(f.pose.x.v + away * push * 0.045, -0.12, 0.5);
  f.pose.y.v = clamp(f.pose.y.v + Math.sign(dy) * push * 0.035, -0.35, 0.35);
  f.pose.yaw.v = clamp(f.pose.yaw.v + away * push * 0.16, -1.6, 1.6);
  f.pose.roll.v = clamp(f.pose.roll.v + away * push * 0.06, -0.7, 0.7);
}

/** One step. True while it still moves visibly. */
export function stepFloat(f: Float, dt: number): boolean {
  let moving = false;
  for (const a of AXES) {
    const s = f.pose[a];
    stepSpring(s, f.target[a], dt, a === "yaw" ? 0.3 : 0.24, 0.62);
    if (Math.abs(s.v) > 0.011 || Math.abs(s.x - f.target[a]) > 0.012) moving = true;
  }
  f.pose.x.x = Math.max(f.pose.x.x, -0.07);
  return moving;
}

/** The change of song, seconds since the key went down. */
export const SONG_SECONDS = 1.9;
export interface Song {
  /** How far the new colour has opened on the display, 0..1. */
  wipe: number;
  /** The key: 1 = down. */
  press: number;
  /** Where the pulse is on the cable, 0 (plug) .. 1 (buds); null when there is none. */
  pulse: number | null;
}
export function songAt(t: number): Song {
  const ease = (v: number) => v * v * (3 - 2 * v);
  const p = (t - 0.18) / 1.25;
  return {
    wipe: ease(clamp((t - 0.06) / 0.7, 0, 1)),
    press: ease(clamp(t / 0.07, 0, 1)) * (1 - ease(clamp((t - 0.16) / 0.2, 0, 1))),
    pulse: p > 0 && p < 1 ? p : null,
  };
}

/** The display flares on a new song and lights the shell: 0..1. */
export const glowAt = (t: number): number => clamp((t - 0.1) / 0.25, 0, 1) * Math.exp(-Math.max(0, t - 0.35) * 2.6);

/** Display inks (linear RGB), one per song. */
export const INKS: readonly (readonly [number, number, number])[] = [
  [1.0, 0.5, 0.1],
  [0.22, 0.85, 0.62],
  [1.0, 0.27, 0.3],
  [0.55, 0.72, 1.0],
  [0.86, 0.82, 0.3],
];
export const inkOf = (track: number): readonly [number, number, number] => INKS[((track % INKS.length) + INKS.length) % INKS.length];
/** The same ink for canvas strokes. */
export const inkCss = (track: number, alpha: number): string => `rgba(${inkOf(track).map((v) => Math.round(255 * Math.pow(v, 1 / 2.2))).join(",")},${alpha.toFixed(3)})`;
