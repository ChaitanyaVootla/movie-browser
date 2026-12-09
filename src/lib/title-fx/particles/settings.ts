/**
 * A title look's layer settings, mapped onto the particle engine. Pure
 * functions, so the mapping is testable without a canvas.
 *
 *   intensity 0-1.5  -> scene alpha multiplier (0 draws nothing)
 *   density   0-2    -> particle count multiplier (0 = no particles and no
 *                       banks: the layer is off); also scales the opacity of
 *                       non-particle features (fog banks, haze sheets)
 *   speed     0.25-2 -> simulation time scale (motion, flicker, drift)
 *   scale     0.5-2  -> sprite size multiplier
 *   color            -> the tint source both color roles read from
 *   wind      degrees -> an extra drift, clockwise from "blowing right";
 *                       rain (a "slant" kind) reads it as its fall angle,
 *                       degrees off vertical, signed (see look.ts rainSlant)
 *   seed             -> a deterministic generator for create + spawns
 *   mist      boolean -> false turns off a kind's built-in mist/haze sheets
 *   band   {from,to}  -> a CSS mask on the canvas: the layer shows only in
 *                       that share of the hero's height (look.ts bandMask)
 *
 * `undefined` settings resolve to the identity: today's look exactly.
 */

import type { LayerSettings } from "@/lib/title-looks/types";
import type { Atmosphere } from "../catalog";
import { KINDS } from "./kinds";
import { resolveBand, type Band, type KindLook } from "./look";
import { mulberry32 } from "./noise";
import type { Env, FxColors, KindSpec, P, Rgb3, Runtime } from "./types";
import { clamp, random, smooth, withRandom } from "./util";

export interface ResolvedSettings {
  intensity: number;
  density: number;
  speed: number;
  scale: number;
  color: LayerSettings["color"];
  /** Degrees, or null when the look sets no wind. */
  wind: number | null;
  seed: number | null;
  /** The kind's built-in mist/haze sheets (default true). */
  mist: boolean;
  /** The vertical band, or null for the whole height. */
  band: Band | null;
}

const num = (v: number | undefined, lo: number, hi: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? clamp(v, lo, hi) : fallback;

export function resolveSettings(s: LayerSettings | undefined): ResolvedSettings {
  return {
    intensity: num(s?.intensity, 0, 1.5, 1),
    density: num(s?.density, 0, 2, 1),
    speed: num(s?.speed, 0.25, 2, 1),
    scale: num(s?.scale, 0.5, 2, 1),
    color: s?.color,
    wind: typeof s?.wind === "number" && Number.isFinite(s.wind) ? s.wind : null,
    seed: typeof s?.seed === "number" && Number.isFinite(s.seed) ? Math.trunc(s.seed) : null,
    mist: s?.mist !== false,
    band: resolveBand(s?.band),
  };
}

/** What a kind is told about its look at create time. */
export function kindLook(r: ResolvedSettings): KindLook {
  return { color: r.color, mist: r.mist, wind: r.wind };
}

/** The drift the engine adds for a kind: none for "slant" kinds, which read the wind as their angle. */
export function kindWind(spec: KindSpec, r: ResolvedSettings): { x: number; y: number } {
  return spec.wind === "slant" ? { x: 0, y: 0 } : windVector(r.wind);
}

/** The kind's count settings with the look's density applied (0 stays 0, past any minimum). */
export function applySettings(spec: KindSpec, s: LayerSettings | undefined): KindSpec {
  const { density } = resolveSettings(s);
  if (density === 1) return spec;
  return { ...spec, density: spec.density * density, min: spec.min * density, max: spec.max * density };
}

/** How many particles a kind runs on this canvas (the engine's count rule). */
export function particleCount(spec: KindSpec, env: Pick<Env, "w" | "h" | "zone" | "desktop" | "bandTop" | "companion">): number {
  // Stage kinds live in part of the canvas: count by the area they use.
  const share = env.zone === "stage" ? (env.desktop ? 0.6 : (env.h - env.bandTop) / Math.max(1, env.h)) : 1;
  const area = (env.w * env.h * share) / 100000;
  // Two kinds on one stage share the room: each thins out.
  const pairK = env.companion ? (spec.pairDensity ?? 0.7) : 1;
  return Math.max(0, Math.round(clamp(area * spec.density, spec.min, spec.max) * pairK));
}

/** Scene opacity: the scroll exit (fully gone at 80% scrolled out) times the look's intensity. */
export function sceneAlpha(exit: number, intensity: number): number {
  return (1 - smooth(0.06, 0.8, exit)) * intensity;
}

const TINTS: Record<"white" | "warm" | "cool", Rgb3> = {
  white: [238, 240, 246],
  warm: [255, 192, 124],
  cool: [150, 192, 255],
};

/** The colors a kind is built with: both roles from one source when the look picks one. */
export function settingsColors(colors: FxColors, color: LayerSettings["color"]): FxColors {
  if (!color) return colors;
  const c = color === "accent" ? colors.accent : color === "secondary" ? colors.secondary : TINTS[color];
  return { accent: c, secondary: c };
}

/** Wind speed in px/s for a look's wind direction. */
export const WIND_SPEED = 26;

/** A drift vector for a wind direction (degrees clockwise from blowing right). */
export function windVector(deg: number | null): { x: number; y: number } {
  if (deg === null) return { x: 0, y: 0 };
  const a = (deg * Math.PI) / 180;
  const x = Math.cos(a) * WIND_SPEED;
  const y = Math.sin(a) * WIND_SPEED;
  return { x: Math.abs(x) < 1e-9 ? 0 : x, y: Math.abs(y) < 1e-9 ? 0 : y };
}

/** A seeded generator, or null for Math.random. */
export function seededRandom(seed: number | null): (() => number) | null {
  return seed === null ? null : mulberry32(seed);
}

export const blankParticle = (z: number): P => ({
  x: 0,
  y: 0,
  z,
  vx: 0,
  vy: 0,
  size: 1,
  rot: 0,
  vr: 0,
  phase: 0,
  age: 0,
  life: 1,
  sprite: 0,
  alpha: 1,
  state: 0,
  a: 0,
  b: 0,
  seed: 0,
});

/**
 * The particle list for a kind on this canvas: depth quantiles with jitter,
 * sorted far to near, each spawned. Runs under the caller's random source.
 */
export function buildParticles(spec: KindSpec, rt: Runtime, env: Env): P[] {
  const n = particleCount(spec, env);
  const zDist = spec.zDist ?? ((r: number) => r);
  const ps: P[] = [];
  for (let i = 0; i < n; i++) {
    const p = blankParticle(clamp(zDist((i + random()) / n), 0, 1));
    p.seed = random();
    ps.push(p);
  }
  ps.sort((a, b) => a.z - b.z);
  for (const p of ps) rt.spawn(p, env, true);
  return ps;
}

/**
 * The first scene a kind would show with these settings (positions, depth
 * and size of every particle). Used by tests to pin determinism; the engine
 * builds the same way.
 */
export function spawnScene(kind: Atmosphere, settings: LayerSettings | undefined, colors: FxColors, env: Env) {
  const r = resolveSettings(settings);
  const spec = applySettings(KINDS[kind], settings);
  return withRandom(seededRandom(r.seed), () => {
    const rt = spec.create(settingsColors(colors, r.color), env, kindLook(r));
    return buildParticles(spec, rt, env).map((p) => ({ x: p.x, y: p.y, z: p.z, size: p.size }));
  });
}

/** Clears a particle for respawn, keeping its depth slot and exit seed. */
export function resetKeepDepth(p: P) {
  const seed = p.seed;
  Object.assign(p, blankParticle(p.z));
  p.seed = seed;
}

/** One simulation step for one particle: the kind's step, respawn, then the look's wind. */
export function advanceParticle(r: Runtime, p: P, env: Env, gen: (() => number) | null) {
  if (!r.step(p, env)) {
    resetKeepDepth(p);
    if (gen) withRandom(gen, () => r.spawn(p, env, false));
    else r.spawn(p, env, false);
  }
  if (env.windX !== 0 || env.windY !== 0) {
    const k = (0.4 + 0.8 * p.z) * env.dt;
    p.x += env.windX * k;
    p.y += env.windY * k;
    // Kinds only test the edge they move toward (a lantern rises, so it
    // never checks the bottom). A wind against their motion can carry a
    // particle out the other side for good, so any edge counts here, and it
    // comes back inside the scene (an initial spawn), not off screen where
    // the same wind would push it straight back out.
    const m = WIND_MARGIN;
    if (p.y > env.h + m || p.y < -m || p.x > env.w + m || p.x < -m) {
      resetKeepDepth(p);
      if (gen) withRandom(gen, () => r.spawn(p, env, true));
      else r.spawn(p, env, true);
    }
  }
}

/** How far past an edge the wind may carry a particle before it respawns (px). */
export const WIND_MARGIN = 160;

/**
 * Runs a kind for `seconds` of simulated time at 30 steps a second (no
 * drawing) and returns where its particles are. For tests.
 */
export function simulateScene(kind: Atmosphere, settings: LayerSettings | undefined, colors: FxColors, env: Env, seconds: number) {
  const r = resolveSettings(settings);
  const spec = applySettings(KINDS[kind], settings);
  const gen = seededRandom(r.seed);
  const wind = kindWind(spec, r);
  const e: Env = { ...env, windX: wind.x, windY: wind.y, dt: 1 / 30 };
  const rt = withRandom(gen, () => spec.create(settingsColors(colors, r.color), e, kindLook(r)));
  const ps = withRandom(gen, () => buildParticles(spec, rt, e));
  withRandom(gen, () => {
    for (let i = 0; i < seconds * 30; i++) {
      e.t += e.dt;
      rt.update?.(e);
      for (const p of ps) advanceParticle(rt, p, e, null);
    }
  });
  return ps.map((p) => ({ x: p.x, y: p.y }));
}
