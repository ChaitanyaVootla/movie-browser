/**
 * The flux capacitor's light chase, as pure state: pulses run from the three
 * tube tips to the hub, over and over. The visitor's speed (pointer and,
 * mainly, scroll) charges it; the chase follows that charge through a
 * critically damped spring, so it eases up and eases down and never jumps.
 * Held at its fastest for a moment it FIRES: one short white bloom from the
 * hub, then the charge is dumped and the chase glides back to its rest.
 *
 * Units: seconds. No DOM, no clock: the caller passes dt and the RNG.
 */

export type Rng = () => number;

/** mulberry32: small, fast, seeded. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Pulse {
  /** Progress along the tube, 0 = the tip, 1 = the hub. */
  p: number;
  /** 1 = an ordinary pulse; a tap's strong pulse is brighter and wider. */
  strength: number;
}

export interface Chase {
  /** The input charge (a leaky integrator of the visitor's speed), 0..1.3. */
  charge: number;
  /** The chase's speed, 0 = rest, 1 = flat out (spring-follows the charge). */
  level: number;
  levelV: number;
  /** Phase towards the next pulse (spawn at 1). */
  phase: number;
  /** The next pause's jitter (seeded), so the rhythm never loops visibly. */
  jitter: number;
  pulses: Pulse[];
  /** Hub glow, 0..~1.6 (the three pulses arriving). */
  hub: number;
  /** How long the chase has been held near its top speed. */
  held: number;
  /** Seconds since the last firing (Infinity = never fired). */
  sinceFire: number;
  /** Bloom intensity, 0..1 (only during the 150 ms after a firing). */
  bloom: number;
  /** Time left with input ignored after a firing (the drop back to rest). */
  spent: number;
  fires: number;
}

export interface ChaseTraits {
  /** Multiplier on the resting chase speed. */
  pace: number;
  /** Seconds between two firings. */
  cooldown: number;
}

/** At rest one pulse takes 0.9 s tip to hub; flat out 0.17 s. */
export const TRAVEL_REST = 0.9;
export const TRAVEL_FAST = 0.17;
/** The soft pause between pulses at rest (before jitter). */
export const PAUSE_REST = 0.8;
/** Flat out, pulses leave every TRAVEL_FAST * OVERLAP_FAST s: ~2.3 in flight, nearly continuous. */
const OVERLAP_FAST = 0.44;
/** Charge time constant: a steady speed v settles the charge at about v * TAU / gain. */
export const CHARGE_TAU = 0.6;
/** Scroll px (per second, times TAU) for a full charge: a steady ~500 px/s scroll fills it. */
export const SCROLL_FULL = 300;
/** Pointer px for a full charge: a brisk ~2700 px/s shake over the hero fills it. */
export const POINTER_FULL = 1600;
/** The spring's natural frequency (rad/s): ~1 s to settle, no overshoot. */
const SPRING_W = 4.2;
/** Level that counts as "flat out", and how long it must be held to fire. */
export const FIRE_LEVEL = 0.92;
export const FIRE_HOLD = 0.45;
/** The bloom's length (s). */
export const BLOOM_S = 0.15;
/** After firing, input is ignored this long so the chase can fall back. */
const SPENT_S = 1.1;
const HUB_TAU = 0.24;

export function createChase(rng: Rng): Chase {
  return {
    charge: 0,
    level: 0,
    levelV: 0,
    // Start partway, so the first pulse comes soon after load.
    phase: 0.55,
    jitter: 0.75 + rng() * 0.5,
    pulses: [],
    hub: 0,
    held: 0,
    sinceFire: Infinity,
    bloom: 0,
    spent: 0,
    fires: 0,
  };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Tip-to-hub travel time at this level. */
export function travelTime(level: number, pace: number): number {
  return lerp(TRAVEL_REST, TRAVEL_FAST, Math.pow(clamp01(level), 1.15)) / pace;
}

/** Time between two pulses leaving the tips at this level (the jitter stretches only the pause). */
export function spawnInterval(level: number, pace: number, jitter = 1): number {
  const l = clamp01(level);
  const pause = (PAUSE_REST * jitter * Math.pow(1 - l, 1.6)) / pace;
  return travelTime(l, pace) * lerp(1, OVERLAP_FAST, l) + pause;
}

/** Adds the visitor's movement to the charge: scroll px (either way) and pointer px over the hero. */
export function feed(c: Chase, scrollPx: number, pointerPx: number): void {
  if (c.spent > 0) return;
  c.charge = Math.min(1.3, c.charge + Math.abs(scrollPx) / SCROLL_FULL + Math.abs(pointerPx) / POINTER_FULL);
}

/** A tap or click on the box: one strong pulse leaves the tips now. */
export function strongPulse(c: Chase): void {
  c.pulses.push({ p: 0, strength: 1.9 });
}

/** True while something is still moving or lit (the caller may sleep otherwise). */
export function isBusy(c: Chase): boolean {
  return c.pulses.length > 0 || c.hub > 0.012 || c.level > 0.01 || c.charge > 0.01 || c.bloom > 0 || c.spent > 0;
}

/** Seconds until the next pulse leaves when nothing else is going on. */
export function untilNextPulse(c: Chase, traits: ChaseTraits): number {
  return Math.max(0, (1 - c.phase) * spawnInterval(c.level, traits.pace, c.jitter));
}

/**
 * Advances the chase by dt seconds. Returns true on the frame it fires.
 */
export function stepChase(c: Chase, dt: number, traits: ChaseTraits, rng: Rng): boolean {
  // Charge leaks away (the speed reading is a ~0.6 s window).
  c.charge *= Math.exp(-dt / CHARGE_TAU);
  if (c.charge < 1e-4) c.charge = 0;
  c.spent = Math.max(0, c.spent - dt);
  const target = c.spent > 0 ? 0 : clamp01(c.charge);

  // Critically damped spring towards the target: eases in, eases out.
  const w = SPRING_W;
  const acc = w * w * (target - c.level) - 2 * w * c.levelV;
  c.levelV += acc * dt;
  c.level += c.levelV * dt;
  if (c.level < 0) {
    c.level = 0;
    c.levelV = Math.max(0, c.levelV);
  } else if (c.level > 1) {
    c.level = 1;
    c.levelV = Math.min(0, c.levelV);
  }
  if (target === 0 && c.level < 0.004 && Math.abs(c.levelV) < 0.01) {
    c.level = 0;
    c.levelV = 0;
  }

  // Pulses: in flight ones run at the current speed (so they speed up smoothly too).
  const travel = travelTime(c.level, traits.pace);
  let arrived = 0;
  for (const pulse of c.pulses) {
    const before = pulse.p;
    pulse.p += dt / travel;
    if (before < 1 && pulse.p >= 1) arrived += pulse.strength;
  }
  // Keep a pulse a little past the hub while its tail drains in.
  c.pulses = c.pulses.filter((pulse) => pulse.p < 1.3);

  c.phase += dt / spawnInterval(c.level, traits.pace, c.jitter);
  if (c.phase >= 1) {
    c.phase -= Math.floor(c.phase);
    c.pulses.push({ p: 0, strength: 1 });
    c.jitter = 0.75 + rng() * 0.5;
  }

  // The hub lights as the three arrive, and holds a steady glow when the chase is fast.
  c.hub = c.hub * Math.exp(-dt / HUB_TAU) + arrived * lerp(0.75, 0.32, c.level);
  c.hub = Math.min(1.6, Math.max(c.hub, c.level * c.level * 0.85));

  // Firing: flat out, held for a moment, cool-down passed.
  c.sinceFire += dt;
  c.bloom = c.sinceFire < BLOOM_S ? bloomCurve(c.sinceFire / BLOOM_S) : 0;
  if (c.level >= FIRE_LEVEL && c.spent === 0) c.held += dt;
  else c.held = Math.max(0, c.held - dt * 2);
  if (c.held >= FIRE_HOLD && c.sinceFire >= traits.cooldown) {
    c.sinceFire = 0;
    c.bloom = bloomCurve(0);
    c.held = 0;
    c.charge = 0;
    c.spent = SPENT_S;
    c.hub = 1.6;
    c.fires++;
    return true;
  }
  return false;
}

/** The bloom over its 150 ms: a fast rise (first ~20%) and a smooth fall. */
export function bloomCurve(t: number): number {
  if (t <= 0) return 0.35;
  if (t >= 1) return 0;
  if (t < 0.2) return 0.35 + 0.65 * (t / 0.2);
  const u = (t - 0.2) / 0.8;
  return 1 - u * u * (3 - 2 * u);
}

/**
 * Brightness of a tube at position s (0 = tip, 1 = hub) from all pulses in
 * flight: each pulse is a bright head with a comet tail behind it (towards the
 * tip), so the light reads as travelling, not as a blink of the whole tube.
 */
export function tubeLight(pulses: readonly Pulse[], s: number, level: number): number {
  const head = lerp(0.09, 0.15, level);
  const tail = lerp(0.17, 0.42, level);
  let v = 0;
  for (const pulse of pulses) {
    const d = s - pulse.p; // > 0 ahead of the head, < 0 in its tail
    const w = pulse.strength > 1 ? 1.35 : 1;
    let k: number;
    if (d >= 0) k = Math.exp(-((d / (head * 0.6 * w)) ** 2));
    else k = Math.exp(d / (tail * w));
    if (pulse.p > 1) k *= Math.max(0, 1 - (pulse.p - 1) / 0.3);
    v += k * pulse.strength;
  }
  return v;
}

/** A composed still for reduced motion and the governor's stop: one pulse caught part-way. */
export function stillChase(): Chase {
  const c = createChase(() => 0.5);
  c.pulses = [{ p: 0.58, strength: 1 }];
  c.hub = 0.22;
  return c;
}
