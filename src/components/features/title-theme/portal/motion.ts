/** How the portal shuts, splats open, burps and drips. Pure; lengths in portal half-heights, y up. */
import { between, clamp, smoothstep, type Rng } from "../kit";
import { ASPECT, DRIPS } from "./shader";

export const OPEN_AT = 0.46;
export const BURP_AT = 1.12;
export const DONE_AT = 2.8;

export interface Pose {
  sx: number;
  sy: number;
  /** Thrown-out lobes of the splat, 1 = just hit. */
  splat: number;
  /** The throat, 0..1. */
  gape: number;
  glow: number;
}
/** The click, `t` seconds in; null = at rest, open. */
export function poseAt(t: number | null): Pose {
  if (t === null) return { sx: 1, sy: 1, splat: 0, gape: 0, glow: 1 };
  if (t < 0.13) {
    // Two lips slapping together.
    const k = (t / 0.13) ** 2;
    return { sx: 1 + 0.24 * k, sy: 1 - 0.95 * k, splat: 0, gape: 0, glow: 1 };
  }
  if (t < 0.21) return { sx: 1.24 * (1 - (t - 0.13) / 0.08), sy: 0.05, splat: 0, gape: 0, glow: 0.8 };
  if (t < OPEN_AT) return { sx: 0, sy: 0, splat: 0, gape: 0, glow: 0 };
  const o = t - OPEN_AT;
  const pop = 1 - Math.exp(-7.5 * o) * Math.cos(15 * o);
  const b = t - BURP_AT;
  // It swallows first, then up it comes.
  const gulp = 0.12 * smoothstep(-0.34, -0.06, b) * (b < 0 ? 1 : Math.exp(-b * 18));
  const belch = b > 0 ? 0.17 * Math.exp(-b * 5) * Math.cos(17 * b) : 0;
  const gape = b < 0 ? 0.35 * smoothstep(-0.2, 0, b) : Math.exp(-b * 3.2) * (b < 0.06 ? 0.35 + 0.65 * (b / 0.06) : 1);
  return { sx: pop - gulp + belch, sy: pop - gulp + belch * 1.2, splat: 1.15 * Math.exp(-o * 6) * clamp(o / 0.04, 0, 1), gape, glow: 1 + 0.9 * Math.exp(-o * 5) };
}

export interface Drip {
  x: number;
  len: number;
  r: number;
  /** Where it is going, how fast; it lets go there. */
  full: number;
  speed: number;
  wait: number;
}
const fresh = (rng: Rng, i: number): Pick<Drip, "x" | "r" | "full" | "speed"> => ({
  x: ASPECT * (-0.72 + (1.44 * (i + 0.5)) / DRIPS + between(rng, -0.09, 0.09)),
  r: between(rng, 0.036, 0.068),
  full: between(rng, 0.24, 0.52),
  speed: between(rng, 0.07, 0.15),
});
export function createDrips(rng: Rng): Drip[] {
  return Array.from({ length: DRIPS }, (_, i) => {
    const d = fresh(rng, i);
    return { ...d, len: d.full * (i % 2 ? between(rng, 0.5, 0.8) : between(rng, 0.1, 0.35)), wait: i % 2 ? 0 : between(rng, 0, 1.5) };
  });
}
/** Thick stuff: it creeps, hurries at the end, and lets go. Returns the drops that fell (x, y, r). */
export function stepDrips(drips: Drip[], dt: number, rng: Rng, hurry = 1): { x: number; y: number; r: number }[] {
  const fell: { x: number; y: number; r: number }[] = [];
  drips.forEach((d, i) => {
    if (d.wait > 0) {
      d.wait -= dt;
      // What stayed on the lip pulls back into it.
      d.len = Math.max(Math.min(d.len, d.full * 0.3), d.len - dt * 0.5);
      return;
    }
    d.len += d.speed * dt * hurry * (0.5 + 2.6 * (d.len / d.full) ** 3);
    if (d.len < d.full) return;
    fell.push({ x: d.x, y: lipY(d.x) - d.len - 0.1, r: d.r * 1.15 });
    const kept = d.len * 0.4;
    Object.assign(d, fresh(rng, i), { x: d.x, len: kept, wait: between(rng, 1.5, 6) });
  });
  return fell;
}
/** Height of the lower lip at x. */
export const lipY = (x: number): number => -Math.sqrt(Math.max(0.05, 1 - (x / ASPECT) ** 2)) + 0.1;

export interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}
/** Screen px, y down. */
export function stepDrops(drops: Drop[], dt: number, gravity: number, floor: number): Drop[] {
  for (const d of drops) {
    d.vy += gravity * dt;
    d.vx *= Math.exp(-dt * 0.8);
    d.x += d.vx * dt;
    d.y += d.vy * dt;
  }
  return drops.filter((d) => d.y < floor);
}
