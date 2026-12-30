/** The memory over time. Pure. */
import { clamp, smoothstep } from "../kit";

/** Seconds: the drop falls, then the ink blooms, finds a scene, and thins out. */
export const FALL = 0.5;
export const BLOOM = 5.8;
export interface Memory {
  /** The drop's height, 1 = where it starts, 0 = on the surface; null = no drop in the air. */
  drop: number | null;
  /** Seconds since the ink entered, -1 = none. */
  ink: number;
  /** How much of it is left. */
  veil: number;
  scene: number;
  /** Light from the pool, 1 = at rest. */
  glow: number;
}
/** `t` seconds after the click (negative = nothing happened). */
export function memory(t: number): Memory {
  if (t < 0 || t >= FALL + BLOOM) return { drop: null, ink: -1, veil: 0, scene: 0, glow: 1 };
  if (t < FALL) return { drop: 1 - (t / FALL) ** 2, ink: -1, veil: 0, scene: 0, glow: 1 };
  const a = t - FALL;
  const veil = smoothstep(0, 0.15, a) * (1 - smoothstep(3.3, BLOOM, a));
  return {
    drop: null,
    ink: a,
    veil,
    scene: smoothstep(1.1, 2.2, a) * (1 - smoothstep(3.0, 4.1, a)),
    glow: 1 + 0.5 * Math.exp(-a * 5) - 0.62 * smoothstep(0.3, 1.9, a) * (1 - smoothstep(3.4, BLOOM, a)),
  };
}

export interface Stir {
  x: number;
  z: number;
  /** Turning, -1..1, and the drag to the side and to the viewer. */
  k: number;
  px: number;
  pz: number;
}
export const createStir = (): Stir => ({ x: 0, z: 0, k: 0, px: 0, pz: 0 });
/** A pointer at (x, z) of the pool moving at (vx, vz) pool radii a second: it drags the memory along and leaves it turning. */
export function stirAt(s: Stir, x: number, z: number, vx: number, vz: number): void {
  const r = Math.hypot(x, z);
  const reach = clamp((1.5 - r) / 0.6, 0, 1);
  if (reach <= 0) return;
  const c = r > 0.86 ? 0.86 / r : 1;
  s.x = x * c;
  s.z = z * c;
  const speed = Math.hypot(vx, vz);
  const push = Math.min(1, speed / 2.2) * reach;
  s.px += ((speed ? vx / speed : 0) * push * 0.5 - s.px) * 0.25;
  s.pz += ((speed ? vz / speed : 0) * push * 0.5 - s.pz) * 0.25;
  // Which way it turns: the side of the pool's middle it passes on.
  const side = x * vz - z * vx;
  s.k = clamp(s.k + (side >= 0 ? 1 : -1) * push * 0.09 + reach * 0.01, -1, 1);
}
/** Lets it calm down; true while it is still worth 60 pictures a second. */
export function calm(s: Stir, dt: number): boolean {
  s.k *= Math.exp(-dt * 0.55);
  s.px *= Math.exp(-dt * 1.6);
  s.pz *= Math.exp(-dt * 1.6);
  return Math.abs(s.k) > 0.06 || Math.hypot(s.px, s.pz) > 0.03;
}
