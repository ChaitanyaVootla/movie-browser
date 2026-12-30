/** The lamp lets go: a slip, a fall, a smash, a pause, and a new one comes down on the winch. Pure state; y down. */
import { smoothstep, stepSpring, type Spring } from "../kit";

export type Phase = "hang" | "slip" | "fall" | "wreck" | "winch";
export interface Fall {
  phase: Phase;
  /** Seconds in the phase. */
  t: number;
  /** How far the lamp has dropped, px. */
  y: number;
  vy: number;
  /** 0..1 of the way to where it lies, a step aside: it is thrown off by the last strand. */
  aside: number;
  /** Its roll, radians. */
  roll: Spring;
  /** 1 = the next lamp is still up in the grid, 0 = in its place. */
  lift: number;
  /** The wreck goes dark. */
  show: number;
  /** The bare pipe is drawn up: 0..1. */
  pipe: number;
}
const SLIP = 0.24;
const GRAVITY = 2500;
export const WRECK = 2.3;
export const WINCH = 3.4;
/** How the wreck lies. */
const LIES = 0.42;
const NOTCHES = 11;

export const createFall = (): Fall => ({ phase: "hang", t: 0, y: 0, vy: 0, aside: 0, roll: { x: 0, v: 0 }, lift: 0, show: 1, pipe: 0 });

export function letGo(f: Fall): boolean {
  if (f.phase !== "hang") return false;
  Object.assign(f, createFall(), { phase: "slip" });
  f.roll.v = 1.2;
  return true;
}
/** The winch pays out by the notch: each one a small drop and a stop. */
export function winchAt(share: number): number {
  const n = Math.min(Math.max(share, 0), 1) * NOTCHES;
  return Math.min(1, (Math.floor(n) + smoothstep(0, 0.7, n - Math.floor(n))) / NOTCHES);
}
/** One step; `drop` = px to the floor. Says when it tears loose, hits, or a notch of the winch catches. */
export function stepFall(f: Fall, dt: number, drop: number): "snap" | "smash" | "notch" | null {
  if (f.phase === "hang") return null;
  f.t += dt;
  if (f.phase === "slip") {
    // It hangs by a thread for a moment, a hand lower and crooked.
    f.y = 9 * smoothstep(0, 0.07, f.t);
    stepSpring(f.roll, 0.11, dt, 5, 0.3);
    if (f.t < SLIP) return null;
    [f.phase, f.t, f.vy, f.roll.v] = ["fall", 0, 40, 0.9];
    return "snap";
  }
  if (f.phase === "fall") {
    f.vy += GRAVITY * dt;
    f.y += f.vy * dt;
    f.roll.x += f.roll.v * dt;
    f.aside = Math.min(1, Math.max(0, f.y / drop)) * 0.85;
    if (f.y < drop) return null;
    [f.phase, f.t, f.y, f.vy, f.roll.v] = ["wreck", 0, drop, -f.vy * 0.17, 3.2];
    return "smash";
  }
  if (f.phase === "wreck") {
    f.vy += GRAVITY * dt;
    f.y = Math.min(drop, f.y + f.vy * dt);
    if (f.y >= drop) f.vy = f.vy > 90 ? -f.vy * 0.2 : 0;
    f.aside += (1 - f.aside) * Math.min(1, dt * 7);
    stepSpring(f.roll, LIES, dt, 2.6, 0.42);
    f.show = 1 - smoothstep(WRECK - 0.6, WRECK - 0.05, f.t);
    f.pipe = smoothstep(0.7, 1.7, f.t);
    if (f.t >= WRECK) Object.assign(f, createFall(), { phase: "winch", lift: 1 });
    return null;
  }
  const before = Math.floor(((f.t - dt) / WINCH) * NOTCHES);
  f.lift = 1 - winchAt(f.t / WINCH);
  if (f.t >= WINCH) Object.assign(f, createFall());
  return Math.floor((f.t / WINCH) * NOTCHES) !== before ? "notch" : null;
}
