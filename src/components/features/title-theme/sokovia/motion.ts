/** How the torn-out ground moves: a great weight on slow springs. Pure; angles in rad, `lift` in shares of its canvas side. */
import { clamp } from "../kit";

export interface Island {
  yaw: number;
  pitch: number;
  roll: number;
  lift: number;
  v: { yaw: number; pitch: number; roll: number; lift: number };
  /** Seconds since the click; below 0 = nothing going on. */
  t: number;
  /** Which way this lurch leans. */
  side: number;
}
export interface Lean {
  yaw: number;
  pitch: number;
  roll: number;
}
/** The ground shudders, then it goes up, hangs, and sinks back. */
export const SHUDDER = 0.32;
export const RISE = 1.55;
const RAISED = 0.15;
const LEVEL: Lean = { yaw: 0, pitch: 0, roll: 0 };

export const createIsland = (): Island => ({ yaw: 0, pitch: 0, roll: 0, lift: 0, v: { yaw: 0, pitch: 0, roll: 0, lift: 0 }, t: -1, side: 1 });

export function lurch(s: Island, side: number): boolean {
  if (s.t >= 0 && s.t < 2.8) return false;
  s.t = 0;
  s.side = side;
  return true;
}
/** Where it leans for a pointer at (x, y), -1..1 from its middle: the near edge dips, as if it weighed something. */
export const leanTo = (x: number, y: number): Lean => ({ yaw: 0.26 * clamp(x, -1, 1), pitch: 0.1 * clamp(y, -1, 1), roll: -0.085 * clamp(x, -1, 1) });

export function jolt(s: Island, dy: number): void {
  s.v.lift = clamp(s.v.lift - dy * 0.0009, -0.25, 0.25);
  s.v.roll += clamp(dy * 0.0006, -0.06, 0.06) * s.side;
}
/** One step. True while it still moves. */
export function stepIsland(s: Island, dt: number, lean: Lean | null): boolean {
  const to = lean ?? LEVEL;
  if (s.t >= 0) s.t += dt;
  const up = s.t > SHUDDER && s.t < RISE;
  const h = Math.min(dt, 0.05) / 4;
  for (let i = 0; i < 4; i++) {
    const pull = (k: "yaw" | "pitch" | "roll" | "lift", target: number, stiff: number, damp: number) => {
      s.v[k] += ((target - s[k]) * stiff - s.v[k] * damp) * h;
      s[k] += s.v[k] * h;
    };
    pull("yaw", to.yaw + (up ? 0.1 * s.side : 0), 7, 3.6);
    pull("pitch", to.pitch + (up ? -0.05 : 0), 9, 3.2);
    pull("roll", to.roll + (up ? 0.12 * s.side : 0), 11, 2.6);
    pull("lift", up ? RAISED : 0, up ? 26 : 9, up ? 5 : 3.4);
  }
  if (s.t > 7) s.t = -1;
  const speed = Math.abs(s.v.yaw) + Math.abs(s.v.pitch) + Math.abs(s.v.roll) + Math.abs(s.v.lift);
  const off = Math.abs(to.yaw - s.yaw) + Math.abs(to.pitch - s.pitch) + Math.abs(to.roll - s.roll) + Math.abs(s.lift);
  if (speed < 0.004 && off < 0.004 && !(s.t >= 0 && s.t < RISE)) {
    s.t = -1;
    return false;
  }
  return true;
}
/** The shudder before it goes up, in px for a canvas of side 1. */
export const tremble = (t: number): number => (t >= 0 && t < SHUDDER + 0.25 ? 0.006 * Math.sin(t * 74) * Math.min(1, t / 0.12) * Math.min(1, (SHUDDER + 0.25 - t) / 0.25) : 0);
/** Rocks shed per second at time `t` after the click. */
export const shedRate = (t: number): number => (t < 0.08 || t > 3 ? 0 : t < SHUDDER ? 22 : t < 0.95 ? 62 : 26 * (1 - (t - 0.95) / 2.05));
