/**
 * The light in the picture, as pure state: pulses that run along the traced curves, the light a
 * held pointer gathers in them, and what letting go (or the box firing) sets off. Seconds and
 * picture pixels; no DOM, no clock of its own.
 */
import type { Rng } from "./chase";

export const LANE_COUNT = 12;
/** Held this long, the light is full. */
export const HOLD_S = 1.5;
/** Two flashes of the whole picture are at least this far apart (never more than three in a second). */
export const FLASH_GAP_S = 0.4;
/** Arc where held light gathers: over the roof. */
export const GATHER_ARC = 500;
/** Past this arc every lane has ended. */
export const LAST_ARC = 1180;

/** How a surge goes: 0 lamp to fire, 1 fire to lamp, 2 from both ends, and then time stands still. */
export type Way = 0 | 1 | 2;

export interface Pulse {
  lane: number;
  arc: number;
  speed: number;
  power: number;
  /** Seconds before it leaves. */
  wait: number;
}

export interface Surge {
  way: Way;
  power: number;
  age: number;
  /** Whether its heads have thrown their sparks. */
  thrown: boolean;
}

export interface Light {
  pulses: Pulse[];
  surge: Surge | null;
  held: boolean;
  /** 0..1, eased. */
  charge: number;
  /** Seconds since the last flash. */
  sinceFlash: number;
  /** Light still in the air after a flash, 0..1.2. */
  flash: number;
  /** How hard the fire burns: 1 at rest. */
  fire: number;
  /** The upward kick of the fire, 0..1. */
  kick: number;
  /** The rolling front in the fire: where it is (picture x), and how strong. */
  roll: { x: number; force: number };
  /** Seconds into the third go; -1 = not running. */
  wonder: number;
}

export const createLight = (): Light => ({
  pulses: [], surge: null, held: false, charge: 0, sinceFlash: 9, flash: 0, fire: 1, kick: 0, roll: { x: 0, force: 0 }, wonder: -1,
});

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Seconds a surge takes from one end to the other; a strong one is quicker. */
export const surgeTime = (power: number): number => 0.56 - 0.2 * clamp01(power);

/** The heads of a surge: arc of the one running right and of the one running left (null = none). It draws back a little first, then goes. */
export function surgeHeads(s: Pick<Surge, "way" | "power" | "age">): { right: number | null; left: number | null } {
  const t = s.age / surgeTime(s.power);
  // Past the end it keeps its speed: the easing curve itself would turn back.
  const run = t > 1 ? 1 + 1.3 * (t - 1) : -0.05 * Math.sin(Math.min(1, t * 2.4) * Math.PI) + t * t * (1.7 - 0.7 * t);
  const right = run * (LAST_ARC + 420);
  const left = LAST_ARC - run * (LAST_ARC + 420);
  return { right: s.way === 1 ? null : right, left: s.way === 0 ? null : left };
}

/** The strength of a release after `held` seconds of holding: a tap is a small one. */
export const powerOf = (charge: number): number => 0.34 + 0.66 * clamp01(charge);

/** Light for some of the lanes, not all at once and never the same twice. */
export function beat(l: Light, strength: number, rng: Rng): void {
  const n = strength > 1 ? 5 : 2 + Math.floor(rng() * 2);
  for (let i = 0; i < n; i++) {
    const lane = Math.floor(rng() * 10);
    if (l.pulses.some((p) => p.lane === lane)) continue;
    l.pulses.push({ lane, arc: -40, speed: 820 + rng() * 620, power: (0.5 + 0.5 * rng()) * Math.min(1.35, 0.55 + 0.5 * strength), wait: i * 0.09 + rng() * 0.16 });
  }
}

/** Starts a surge. False when the last one is so fresh that this one may only add sparks. */
export function release(l: Light, way: Way, power: number): boolean {
  l.held = false;
  if (l.surge && l.surge.age < FLASH_GAP_S) {
    l.surge.power = Math.min(1, l.surge.power + 0.1);
    return false;
  }
  l.surge = { way, power, age: 0, thrown: false };
  l.pulses = [];
  return true;
}

export interface Thrown {
  /** A pulse reached the end of its lane. */
  lanes: Pulse[];
  /** The surge arrived: sparks at the ends it reached, light on the letters. */
  surge: Surge | null;
}

/** One step. Tells what left the curves in it. */
export function stepLight(l: Light, dt: number, laneEnds: readonly number[]): Thrown {
  const out: Thrown = { lanes: [], surge: null };
  l.sinceFlash += dt;
  l.charge = l.held ? Math.min(1, l.charge + dt / HOLD_S) : Math.max(0, l.charge - dt / 0.22);
  for (const p of l.pulses) {
    if (p.wait > 0) {
      p.wait -= dt;
      continue;
    }
    // Slower over the bonnet, quick over the roof.
    const before = p.arc;
    p.arc += p.speed * (0.7 + 0.6 * smooth(200, 700, p.arc)) * dt;
    const end = laneEnds[p.lane] ?? LAST_ARC;
    if (before < end && p.arc >= end) out.lanes.push({ ...p });
  }
  l.pulses = l.pulses.filter((p) => p.arc < LAST_ARC + 380);

  const s = l.surge;
  if (s) {
    s.age += dt;
    const there = surgeTime(s.power);
    if (!s.thrown && s.age >= there * 0.86) {
      s.thrown = true;
      out.surge = { ...s };
      const fair = l.sinceFlash >= FLASH_GAP_S;
      l.flash = Math.max(l.flash, s.power * (fair ? 1 : 0.3));
      if (fair) l.sinceFlash = 0;
      l.kick = Math.max(l.kick, s.power);
      l.roll = { x: 1240, force: s.power };
      if (s.way === 2) l.wonder = 0;
    }
    if (s.age > there + 1.4) l.surge = null;
  }
  l.flash *= Math.exp(-dt / 0.34);
  if (l.flash < 0.004) l.flash = 0;
  l.kick *= Math.exp(-dt / 0.3);
  if (l.kick < 0.004) l.kick = 0;
  // The roll starts fast and spends itself on the way out of the picture.
  l.roll.x += (260 + 900 * l.roll.force) * dt;
  l.roll.force *= Math.exp(-dt / 0.75);
  if (l.roll.force < 0.01) l.roll.force = 0;
  const wanted = (l.held ? 1 - 0.62 * l.charge : 1) + 1.5 * l.kick;
  l.fire += (wanted - l.fire) * (1 - Math.exp(-dt / (wanted > l.fire ? 0.06 : 0.32)));
  if (l.wonder >= 0) {
    l.wonder += dt;
    if (l.wonder > WONDER_S) l.wonder = -1;
  }
  return out;
}

/** The third go, start to end. */
export const WONDER_S = 7.4;

export interface Wonder {
  /** How fast time runs for fire, smoke and sparks. */
  time: number;
  /** How far the smoke has opened on the stars. */
  open: number;
  /** How wet the road is. */
  wet: number;
}

/** Everything stops in mid-air, the sparks stay up as stars over a wet road, then they are let go. */
export function wonderAt(age: number): Wonder {
  if (age < 0) return { time: 1, open: 0, wet: 0 };
  const stop = smooth(0.25, 0.6, age);
  const again = smooth(1.5, 2.6, age) * 0.3 + smooth(5.4, 6.4, age) * 0.7;
  return {
    time: 1 - stop * (1 - again),
    open: smooth(0.5, 2.1, age) * (1 - smooth(5.6, WONDER_S, age)),
    wet: smooth(0.05, 1.3, age) * (1 - smooth(5.9, WONDER_S, age)),
  };
}

export const isLively = (l: Light): boolean => l.held || l.charge > 0 || l.surge !== null || l.flash > 0.02 || l.kick > 0.02 || l.wonder >= 0;
