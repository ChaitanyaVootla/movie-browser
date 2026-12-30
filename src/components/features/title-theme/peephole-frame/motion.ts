/** The frame on its nail and the three knocks. Pure: angles in radians, seconds. */
import { clamp, smoothstep, stepSpring, type Spring } from "../kit";

/** It has never hung straight. */
export const CROOKED = -0.045;
const KNOCKS = [0.05, 0.27, 0.49] as const;
const OPEN = 0.82;
const SHUT = 4.05;
export const VISIT_SECONDS = 4.6;

export interface Hang {
  a: Spring;
  /** Where it would rest: moves when it is knocked askew, comes back slowly. */
  rest: number;
  /** The door's own shudder, px at a frame height of 200. */
  door: Spring;
  /** Seconds into a visit; < 0 = nobody there. */
  visit: number;
  knocked: number;
}
export const createHang = (): Hang => ({ a: { x: CROOKED, v: 0 }, rest: CROOKED, door: { x: 0, v: 0 }, visit: -1, knocked: 0 });

/** The pointer brushes by: `side` -1..1 (left / right of the nail), speeds in frame heights per second. */
export function brush(h: Hang, side: number, vx: number, vy: number, near: number): void {
  const push = clamp(vx * 0.16 - vy * side * 0.12, -0.6, 0.6) * near;
  h.a.v -= push * 0.55;
  h.rest = clamp(h.rest - push * 0.018, CROOKED - 0.13, CROOKED + 0.17);
}
export function knock(h: Hang): boolean {
  if (h.visit >= 0) return false;
  h.visit = 0;
  h.knocked = 0;
  return true;
}
/** One step; `onKnock(i)` for each of the three. True while anything moves. */
export function stepHang(h: Hang, dt: number, onKnock: (i: number) => void): boolean {
  if (h.visit >= 0) {
    h.visit += dt;
    while (h.knocked < KNOCKS.length && h.visit >= KNOCKS[h.knocked]) {
      const i = h.knocked++;
      h.door.v += [240, 260, 330][i];
      h.a.v += [0.75, -0.62, 1.05][i];
      onKnock(i);
    }
    if (h.visit > VISIT_SECONDS) h.visit = -1;
  }
  h.rest += (CROOKED - h.rest) * (1 - Math.exp(-dt * 0.35));
  if (Math.abs(h.rest - CROOKED) < 0.0015) h.rest = CROOKED;
  stepSpring(h.a, h.rest, dt, 1.15, 0.13);
  stepSpring(h.door, 0, dt, 15, 0.22);
  return h.visit >= 0 || h.rest !== CROOKED || Math.abs(h.a.x - h.rest) > 0.0006 || Math.abs(h.a.v) > 0.004 || Math.abs(h.door.v) > 3;
}
/** How far the eye is at the lens: 0 = the peephole on the door, 1 = the hallway fills the opening. */
export function lensOpen(visit: number): number {
  if (visit < OPEN || visit > SHUT + 0.5) return 0;
  const up = smoothstep(0, 1, (visit - OPEN) / 0.46);
  const down = smoothstep(0, 1, (visit - SHUT) / 0.36);
  // Leaning in overshoots a hair.
  return (up + 0.05 * Math.sin(up * Math.PI)) * (1 - down);
}
/** Seconds since the visitor may show himself. */
export const onStage = (visit: number): number => visit - OPEN - 0.42;
