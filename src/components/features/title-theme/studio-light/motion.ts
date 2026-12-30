/** The lantern's aim, shutters, filament and swing. Pure state; angles in radians. */
import { clamp, smoothstep, springAtRest, stepPendulum, stepSpring, type Point, type Spring } from "../kit";

export interface Aim {
  /** Positive turns its front to the right. */
  yaw: number;
  /** Positive looks down. */
  tilt: number;
}
export interface Lantern {
  yaw: Spring;
  tilt: Spring;
  /** Shutters: 0 closed to a slit, 1 wide open. */
  door: Spring;
  /** The whole drop pipe, from the top of the hero. */
  swing: Spring;
  /** Seconds since it was switched on; null = off. */
  lit: number | null;
  /** 0..1, what the filament gives now. */
  power: number;
}
export const REST: Aim = { yaw: -0.72, tilt: 0.42 };
/** Parked shutters stand a little open: you can see it has a lens. */
export const PARKED = 0.42;
const WARM = 1.15;
const FADE = 1.5;

export const createLantern = (rest: Aim = REST): Lantern => ({
  yaw: { x: rest.yaw, v: 0 },
  tilt: { x: rest.tilt, v: 0 },
  door: { x: PARKED, v: 0 },
  swing: { x: 0, v: 0 },
  lit: null,
  power: 0,
});

/** Where to look so the beam passes through a point `dx`, `dy` px from the lens (y down). */
export function aimAt(dx: number, dy: number, depth: number): Aim {
  return {
    yaw: clamp(Math.atan2(dx, depth), -1.2, 1.2),
    tilt: clamp(Math.atan2(dy, Math.hypot(dx, depth)), -0.12, 0.95),
  };
}
/** The way it looks, on screen: a direction (y down) and how long the beam appears, 0 (at you) to 1 (side on). */
export function onScreen(yaw: number, tilt: number): { x: number; y: number; length: number; angle: number } {
  const x = Math.sin(yaw) * Math.cos(tilt);
  const y = Math.sin(tilt);
  return { x, y, length: Math.hypot(x, y), angle: Math.atan2(y, x) };
}
/** A big cold filament: a false start, a stutter, a slow bloom; an orange afterglow when the switch goes. */
export function filament(t: number, hold: number): number {
  if (t < 0.1) return 0;
  if (t < WARM) {
    const stutter = t < 0.52 ? (Math.sin(t * 71) > 0.1 ? 0.34 : 0.05) : 1;
    return stutter * (0.25 + 0.75 * smoothstep(0.35, WARM, t));
  }
  if (t < hold) return 1;
  const k = (t - hold) / FADE;
  return k >= 1 ? 0 : (1 - k) ** 2.4;
}
export function switchOn(l: Lantern): boolean {
  // While it burns a second click only knocks it.
  l.swing.v += 0.09;
  if (l.lit !== null) return true;
  l.lit = 0;
  l.tilt.v += 0.9;
  return true;
}
/** Is the point in the light? 0..1, for a beam from `lens` along `angle` (radians, y down), `reach` px long. */
export function inBeam(p: Point, lens: Point, angle: number, reach: number, spread = 0.2): number {
  const dx = p.x - lens.x;
  const dy = p.y - lens.y;
  const along = dx * Math.cos(angle) + dy * Math.sin(angle);
  if (along <= 0 || along > reach) return 0;
  const off = Math.abs(dy * Math.cos(angle) - dx * Math.sin(angle)) / (reach * 0.07 + along * spread);
  return (1 - smoothstep(0.55, 1, off)) * (1 - along / reach) ** 0.7;
}
export function stepLantern(l: Lantern, dt: number, want: Aim | null, hold: number, pipe: number, rest: Aim = REST): boolean {
  const to = want ?? rest;
  // Heavy on its bolt: it lags, passes a little, settles.
  stepSpring(l.yaw, to.yaw, dt, 0.62, 0.78);
  stepSpring(l.tilt, to.tilt, dt, 0.7, 0.7);
  if (l.lit !== null) {
    l.lit += dt;
    l.power = filament(l.lit, hold);
    if (l.lit > hold + FADE) l.lit = null;
  } else l.power = 0;
  const open = l.lit !== null && l.lit > 0.25 && l.lit < hold + 0.5 ? 1 : PARKED;
  stepSpring(l.door, open, dt, 1.25, 0.62);
  stepPendulum(l.swing, dt, pipe, 2600, 0.9);
  return !(
    l.lit === null &&
    springAtRest(l.yaw, to.yaw, 0.002) &&
    springAtRest(l.tilt, to.tilt, 0.002) &&
    springAtRest(l.door, open, 0.004) &&
    Math.abs(l.swing.x) < 0.0006 &&
    Math.abs(l.swing.v) < 0.003
  );
}
