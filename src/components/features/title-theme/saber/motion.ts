/**
 * The saber's motion, pure (no DOM): ignition and retraction, the hum (a
 * flickering core and a slowly breathing glow), the swell when the pointer
 * comes near, the blade shortening with the scroll, and the short fan of
 * afterglow a fast pass across the blade leaves behind.
 *
 * Times are performance.now() milliseconds. Everything eases: the blade grows
 * out of the hilt fast and settles (ease-out), and goes back in tip first,
 * speeding up as it goes (ease-in), as it does on film.
 */

export const IGNITE_MS = 350;
export const RETRACT_MS = 300;
/** The glow arrives (and leaves) a beat after the core. */
export const GLOW_LAG_MS = 30;
/** However fast the core runs, the glow's front keeps within this many px of the core's tip. */
export const GLOW_MAX_GAP_PX = 14;
export const TRAIL_MS = 300;
/** The widest the afterglow fan opens (radians), at full strength. */
export const TRAIL_ANGLE = 0.14;
/** Two toggles closer than this are one (a double click is not on-off). */
export const TOGGLE_GAP_MS = 380;

export type SaberPhase = "off" | "igniting" | "on" | "retracting";

export interface SaberTrail {
  at: number;
  /** +1: the pointer crossed downward (the fan opens below the blade); -1: upward. */
  dir: 1 | -1;
  /** 0.35..1 from the pointer's speed. */
  strength: number;
  /** Where along the blade it crossed, 0 (emitter) .. 1 (tip). */
  along: number;
}

export interface SaberState {
  phase: SaberPhase;
  /** When the current phase started. */
  phaseAt: number;
  /** Extension when the current phase started (a toggle mid-move starts from there). */
  from: number;
  /** The visitor's last word: true = lit (the saber ignites by itself at `igniteAt`). */
  wantLit: boolean;
  igniteAt: number;
  lastToggle: number;
  /** Smoothed pointer nearness 0..1. */
  prox: number;
  /** Smoothed scroll factor: 1 at the top of the page, 0 once half the hero is gone. */
  scroll: number;
  /** The hum's clocks (s): the flicker runs faster when the pointer is near. */
  flickT: number;
  breathT: number;
  /** Seeded phases so no two visits hum alike. */
  ph: readonly number[];
  trail: SaberTrail | null;
  unstable: number;
  /** The blade's full length in px (set from the layout): the glow's gap behind the core is in px. */
  len: number;
  /**
   * How much wider (a share of its rest width) the glow may swell before its body would reach
   * what lies under the saber (set from the layout). Swell beyond it turns into brightness.
   */
  swellCap: number;
}

export interface SaberPose {
  /** Core extension 0..1 (scroll included). */
  ext: number;
  /** Glow extension 0..1 (a beat behind the core). */
  glowExt: number;
  /** Core opacity and thickness scale. */
  core: number;
  coreW: number;
  /** Glow opacity and thickness scale. */
  glow: number;
  glowW: number;
  /** The light the blade throws on the logo and the hilt, 0..~1.3. */
  light: number;
  /** The light on the ground round the blade, 0..~1 (no pointer swell). */
  groundLight: number;
  /** The afterglow fan, when there is one: its opacity and opening angle (radians, signed). */
  trail: { alpha: number; angle: number; along: number } | null;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const easeOutCubic = (u: number) => 1 - (1 - clamp01(u)) ** 3;
export const easeInCubic = (u: number) => clamp01(u) ** 3;

/** Mulberry32: a small seeded generator. */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth 1D value noise in -1..1 (hashed lattice, cosine-eased). */
export function noise1(x: number, salt: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const h = (n: number) => {
    const s = Math.sin((n + salt * 17.13) * 127.1) * 43758.5453;
    return (s - Math.floor(s)) * 2 - 1;
  };
  const u = (1 - Math.cos(f * Math.PI)) / 2;
  return h(i) * (1 - u) + h(i + 1) * u;
}

export function createSaber(now: number, igniteDelayS: number, rng: () => number, unstable = 0): SaberState {
  return {
    phase: "off",
    phaseAt: now,
    from: 0,
    wantLit: true,
    igniteAt: now + igniteDelayS * 1000,
    lastToggle: -1e9,
    prox: 0,
    scroll: 1,
    flickT: rng() * 100,
    breathT: rng() * 100,
    ph: [rng(), rng(), rng(), rng(), rng(), rng()].map((v) => v * Math.PI * 2),
    trail: null,
    unstable,
    len: 480,
    swellCap: 0.42,
  };
}

/** A lit, steady saber (reduced motion, the governor's still, and tests). */
export function litSaber(now: number, rng: () => number, unstable = 0): SaberState {
  const s = createSaber(now, 0, rng, unstable);
  s.phase = "on";
  s.phaseAt = now - 10_000;
  s.from = 1;
  s.igniteAt = now - 10_000;
  return s;
}

/** Core extension from the phase alone (no scroll). */
export function coreExtension(s: SaberState, now: number): number {
  switch (s.phase) {
    case "off":
      return 0;
    case "on":
      return 1;
    case "igniting": {
      // Start from `from` on the same curve: find where on it `from` sits.
      const u0 = 1 - Math.cbrt(1 - clamp01(s.from));
      return easeOutCubic(u0 + (now - s.phaseAt) / IGNITE_MS);
    }
    case "retracting":
      return s.from * (1 - easeInCubic((now - s.phaseAt) / RETRACT_MS));
  }
}

function glowExtension(s: SaberState, now: number): number {
  switch (s.phase) {
    case "off":
      return 0;
    case "on":
      return 1;
    case "igniting": {
      // A beat behind the core, but never more than a short gap behind its tip.
      const u0 = 1 - Math.cbrt(1 - clamp01(s.from));
      const lagged = easeOutCubic(u0 + (now - s.phaseAt - GLOW_LAG_MS) / IGNITE_MS);
      return Math.max(lagged, coreExtension(s, now) - GLOW_MAX_GAP_PX / Math.max(1, s.len));
    }
    case "retracting":
      return s.from * (1 - easeInCubic((now - s.phaseAt - GLOW_LAG_MS * 0.3) / RETRACT_MS));
  }
}

function ignite(s: SaberState, now: number): void {
  s.from = coreExtension(s, now);
  s.phase = "igniting";
  s.phaseAt = now;
}

function retract(s: SaberState, now: number): void {
  s.from = coreExtension(s, now);
  s.phase = s.from > 0.001 ? "retracting" : "off";
  s.phaseAt = now;
}

/** A click or tap: lit goes dark, dark ignites. False when it came too soon after the last one. */
export function toggle(s: SaberState, now: number): boolean {
  if (now - s.lastToggle < TOGGLE_GAP_MS) return false;
  s.lastToggle = now;
  const lit = s.phase === "on" || s.phase === "igniting" || (s.phase === "off" && s.wantLit && now < s.igniteAt);
  if (lit) {
    s.wantLit = false;
    retract(s, now);
  } else {
    s.wantLit = true;
    s.igniteAt = now;
    ignite(s, now);
  }
  return true;
}

/** A fast pass of the pointer across the lit blade. */
export function swish(s: SaberState, now: number, dir: 1 | -1, speed: number, along: number): void {
  if (s.phase !== "on" || s.scroll < 0.3) return;
  const strength = Math.min(1, Math.max(0.35, speed / 2600));
  const live = s.trail && now - s.trail.at < TRAIL_MS * 0.5;
  // A second pass while the first still glows widens it rather than restarting it small.
  s.trail = { at: now, dir, strength: live && s.trail ? Math.max(strength, s.trail.strength) : strength, along: clamp01(along) };
}

/**
 * Advance: the phases, the smoothed inputs and the hum's clocks. `proxTarget`
 * is the pointer's nearness to the blade (0..1), `scrollTarget` 1 at the top
 * of the page and 0 once half the hero is gone.
 */
export function stepSaber(s: SaberState, dt: number, now: number, proxTarget: number, scrollTarget: number): void {
  if (s.phase === "off" && s.wantLit && now >= s.igniteAt) ignite(s, now);
  if (s.phase === "igniting" && now - s.phaseAt >= IGNITE_MS + GLOW_LAG_MS) {
    s.phase = "on";
    s.phaseAt = now;
    s.from = 1;
  }
  if (s.phase === "retracting" && now - s.phaseAt >= RETRACT_MS + GLOW_LAG_MS) {
    s.phase = "off";
    s.phaseAt = now;
    s.from = 0;
  }
  // Nearness rises quickly (the hum answers) and falls away slowly.
  const pk = 1 - Math.exp(-dt / (proxTarget > s.prox ? 0.16 : 0.5));
  s.prox += (proxTarget - s.prox) * pk;
  if (s.prox < 0.001) s.prox = 0;
  const sk = 1 - Math.exp(-dt / 0.09);
  s.scroll += (scrollTarget - s.scroll) * sk;
  if (Math.abs(s.scroll - scrollTarget) < 0.002) s.scroll = scrollTarget;
  s.flickT += dt * (1 + 1.6 * s.prox);
  s.breathT += dt;
  if (s.trail && now - s.trail.at > TRAIL_MS) s.trail = null;
}

/** The hum: -1..1, fast and irregular (the 1977 blades changed a little every frame). */
function hum(s: SaberState): number {
  const t = s.flickT;
  return (
    0.45 * Math.sin(t * 2 * Math.PI * 7.3 + s.ph[0]) +
    0.25 * Math.sin(t * 2 * Math.PI * 12.9 + s.ph[1]) +
    0.3 * noise1(t * 22, s.ph[2])
  );
}

/** The glow's slow breath: -1..1 over a few seconds, never quite periodic. */
function breath(s: SaberState): number {
  const t = s.breathT;
  return 0.6 * Math.sin((t * 2 * Math.PI) / 3.3 + s.ph[3]) + 0.4 * Math.sin((t * 2 * Math.PI) / 5.1 + s.ph[4]);
}

export function saberPose(s: SaberState, now: number): SaberPose {
  const k = s.scroll;
  const ext = coreExtension(s, now) * k;
  const glowExt = clamp01(glowExtension(s, now)) * k;
  const n = hum(s);
  const b = breath(s);
  const p = s.prox;
  // Flicker 3-5% (more when the pointer is near, and on an unstable blade).
  const amp = 0.035 + 0.025 * p + 0.12 * s.unstable;
  const crackle = s.unstable > 0 ? Math.max(0, noise1(s.flickT * 9, s.ph[5]) - 0.55) * s.unstable * 0.9 : 0;
  const core = ext > 0 ? Math.min(1, 1 - amp * (0.5 + 0.5 * n) + crackle * 0.2) : 0;
  // The swell (pointer near, and the surge as it reaches full length) widens the glow only as far as
  // the layout allows; what is left over makes it brighter instead.
  const sinceOn = s.phase === "on" ? now - s.phaseAt : s.phase === "igniting" ? 0 : 1e9;
  const surge = s.phase === "on" ? Math.exp(-sinceOn / 260) * 0.18 : 0;
  const wantW = 0.42 * p + surge * 0.8;
  const cap = Math.max(0, s.swellCap);
  const swellW = Math.min(wantW, cap);
  const bright = wantW > 0 ? (wantW - swellW) / 0.42 : 0;
  // Room to swell (0..1 of the full swell): where there is none, the glow keeps its rest width and
  // brightness (its soft edge already lies near the meta row) and the core and the light it throws
  // carry the reaction instead.
  const room = Math.min(1, cap / 0.42);
  const coreW = 1 + 0.035 * n + 0.1 * p + 0.38 * bright + crackle * 0.6;
  // The glow is at full strength once the blade is a quarter out (it never trails as a bare wire), then breathes.
  const glowOn = clamp01(glowExt * 4);
  // The surge as it reaches full length: a quick swell that settles (local, never a flash over the hero).
  const glow = glowOn * Math.min(1, 0.8 + 0.06 * b + 0.04 * n + 0.14 * p * room + surge * room);
  const glowW = 1 + 0.05 * b + 0.025 * n + swellW + crackle * 0.4;
  const light = glowExt * (0.9 + 0.06 * b + 0.03 * n + 0.25 * p + 0.2 * bright + surge);
  // The light on the ground round the blade does not swell with the pointer (it would reach the
  // meta row); it only follows the blade and its breath.
  const groundLight = glowExt * (0.9 + 0.06 * b + 0.03 * n);
  let trail: SaberPose["trail"] = null;
  if (s.trail) {
    const u = (now - s.trail.at) / TRAIL_MS;
    if (u < 1) {
      const fade = (1 - u) ** 1.25;
      // The fan opens out over its first moments, then only fades.
      const open = easeOutCubic(u * 2.5);
      trail = { alpha: fade * s.trail.strength * glowOn, angle: s.trail.dir * s.trail.strength * TRAIL_ANGLE * open, along: s.trail.along };
    }
  }
  return { ext, glowExt, core, coreW, glow, glowW, light, groundLight, trail };
}

/** Nothing moves: off and nothing fading (the loop can sleep). */
export function isDark(s: SaberState): boolean {
  return s.phase === "off" && !s.trail;
}

/** Lit and undisturbed: only the hum runs, which reads as well at a film's frame rate. */
export function isSteady(s: SaberState, scrollTarget: number): boolean {
  return s.phase === "on" && !s.trail && s.prox < 0.01 && Math.abs(s.scroll - scrollTarget) < 0.002;
}

/** Nearness 0..1 of a point to the lit part of the blade (a segment from the emitter). */
export function bladeNearness(
  px: number,
  py: number,
  emitterX: number,
  y: number,
  litLen: number,
  reach: number
): number {
  if (litLen <= 1) return 0;
  const cx = Math.min(emitterX + litLen, Math.max(emitterX, px));
  const d = Math.hypot(px - cx, py - y);
  const inner = reach * 0.2;
  if (d <= inner) return 1;
  if (d >= reach) return 0;
  const u = (d - inner) / (reach - inner);
  return 1 - u * u * (3 - 2 * u);
}
