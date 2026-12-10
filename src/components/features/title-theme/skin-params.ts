/**
 * Authored skin params (`ResolvedLook.skin.params`, untyped `number | string`)
 * parsed at the skin boundary into typed, clamped values. Pure; never throws:
 * a missing, non-numeric or non-finite value takes today's default.
 */

export type SkinParams = Readonly<Record<string, number | string>> | undefined;

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export interface BlackHoleSkinParams {
  /** Camera elevation above the disk plane, degrees. */
  tilt: number;
  /** Disk inner / outer radius in Schwarzschild radii (the shader's units). */
  diskInner: number;
  diskOuter: number;
  /** Largest camera orbit the pointer / finger / phone tilt asks for, degrees. 0 = no orbit. */
  orbit: number;
  /** Starfield density and brightness around the hole, 0..1.5 [1]. */
  stars: number;
}

export const BLACK_HOLE_DEFAULTS: BlackHoleSkinParams = { tilt: 5, diskInner: 2.6, diskOuter: 10.5, orbit: 55, stars: 1 };

/** Smallest gap kept between the inner and outer disk radius. */
const MIN_DISK_GAP = 2;

/**
 * Ranges (default in brackets):
 * - tilt 0..30 degrees [5]: 0 is edge-on, 30 opens the disk into a ring.
 * - diskInner 2..5 rs [2.6]: the shadow is ~2.6 rs, so below 2 the disk
 *   would sit inside it.
 * - diskOuter 6..14 rs [10.5]; kept at least 2 rs beyond diskInner (the outer
 *   edge moves, never the inner one, when they collide).
 * - orbit 0..90 degrees [55]: how far round the hole the camera swings with the
 *   pointer; 0 keeps only the pointer's up/down (elevation) and the fall-in.
 * - stars 0..1.5 [1]: the lensed starfield's density/brightness, so it can match
 *   the still behind it (0 = no stars).
 */
export function parseBlackHoleParams(params: SkinParams): BlackHoleSkinParams {
  const d = BLACK_HOLE_DEFAULTS;
  const tilt = num(params?.tilt, d.tilt, 0, 30);
  const diskInner = num(params?.diskInner, d.diskInner, 2, 5);
  let diskOuter = num(params?.diskOuter, d.diskOuter, 6, 14);
  if (diskOuter < diskInner + MIN_DISK_GAP) diskOuter = diskInner + MIN_DISK_GAP;
  const orbit = num(params?.orbit, d.orbit, 0, 90);
  const stars = num(params?.stars, d.stars, 0, 1.5);
  return { tilt, diskInner, diskOuter, orbit, stars };
}

export interface DuneSkinParams {
  /** Most grains the logo + drift may use on a desktop screen (phones get 60% of it). */
  grainCap: number;
}

export const DUNE_DEFAULTS: DuneSkinParams = { grainCap: 10000 };

/** grainCap: integer 1000..20000 [10000], never above twice today's cap. */
export function parseDuneParams(params: SkinParams): DuneSkinParams {
  return { grainCap: Math.round(num(params?.grainCap, DUNE_DEFAULTS.grainCap, 1000, 20000)) };
}
