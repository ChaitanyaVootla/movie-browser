/** The colony: who walks where. Pure. Lengths in body lengths along the road, seconds. */
import { clamp, createRng } from "../kit";

export type State = "march" | "flee" | "sniff" | "fetch" | "ready" | "carry" | "fly" | "away";
export interface Ant {
  s: number;
  /** +1 = home to the nest, -1 = out for more. */
  dir: 1 | -1;
  v: number;
  state: State;
  t: number;
  /** How long the current flee / sniff / absence lasts. */
  hold: number;
  /** Leg phase, turns. */
  phase: number;
  size: number;
  winged: boolean;
  /** -1..1: which way it faces; passes through 0 in a turn. */
  face: number;
  /** 0..1: how busily the antennae stroke. */
  feel: number;
  cube: Cube | null;
  /** Its place at the cube: -1 behind, +1 in front (walks backwards, pulling). */
  slot: number;
  met: number;
}
export interface Cube {
  s: number;
  /** Height over the road. */
  h: number;
  vh: number;
  state: "fall" | "lie" | "carried";
  t: number;
  /** The visitor's cube: carried off at a run, then gone. */
  gift: boolean;
}
export interface Colony {
  length: number;
  ants: Ant[];
  cubes: Cube[];
  t: number;
  /** The whole trail walks, then rests: seconds left of the current spell. */
  walking: boolean;
  spell: number;
  /** Everybody holds still (the ground shook). */
  frozen: number;
  rng: () => number;
}

const CRUISE = 1.15;
const RUN = 5.2;
const CARRY = 0.95;
const HURRY = 4.6;
/** Distance of a carrier's middle from the cube's middle. */
export const GRIP = 0.74;

export function createColony(length: number, crowd: number, seed: number): Colony {
  const rng = createRng(seed);
  const home = Math.max(3, Math.round((length / 2.8) * crowd));
  const cube: Cube = { s: length * 0.6, h: 0, vh: 0, state: "carried", t: 0, gift: false };
  const ants: Ant[] = [];
  const add = (s: number, dir: 1 | -1, more: Partial<Ant> = {}) =>
    ants.push({ s, dir, v: 0, state: "march", t: 0, hold: 0, phase: rng(), size: 0.94 + rng() * 0.12, winged: false, face: dir, feel: 0, cube: null, slot: 0, met: 0, ...more });
  add(cube.s - GRIP, 1, { state: "carry", cube, slot: -1 });
  add(cube.s + GRIP, 1, { state: "carry", cube, slot: 1, face: -1 });
  for (let i = 0; i < home; i++) {
    const s = ((i + 0.4 + rng() * 0.2) / home) * length;
    if (Math.abs(s - cube.s) > 2.5 && Math.abs(s - length * 0.87) > 2) add(s, 1);
  }
  add(length * 0.87, 1, { winged: true, size: 1.4 });
  const out = Math.max(1, Math.round(home * 0.2));
  for (let i = 0; i < out; i++) add(((i + 0.55 + rng() * 0.3) / out) * length, -1);
  return { length, ants, cubes: [cube], t: 9, walking: false, spell: 1.2, frozen: 0, rng };
}

/** Something big comes near `s`: whoever is within `reach` runs. Returns whether anybody did. */
export function scatter(c: Colony, s: number, reach: number): boolean {
  let any = false;
  for (const a of c.ants) {
    if (Math.abs(a.s - s) > reach || a.state === "flee" || a.state === "fly" || a.state === "away") continue;
    any = true;
    a.t = 0;
    if (a.winged) {
      a.state = "fly";
      continue;
    }
    if (a.cube?.state === "carried") {
      a.cube.state = "lie";
      a.cube.t = 0;
    }
    a.state = "flee";
    a.v = (a.s >= s ? 1 : -1) * RUN * (0.7 + c.rng() * 0.6);
    a.hold = 0.45 + c.rng() * 0.6;
  }
  return any;
}

/** A cube is put down over `s`, falling from `height`. */
export function putDown(c: Colony, s: number, height: number): boolean {
  if (c.cubes.some((k) => k.gift)) return false;
  const cube: Cube = { s: clamp(s, 2, c.length - 4), h: height, vh: 0, state: "fall", t: 0, gift: true };
  c.cubes.push(cube);
  const free = c.ants.filter((a) => !a.winged && !a.cube && a.state !== "away").sort((a, b) => Math.abs(a.s - cube.s) - Math.abs(b.s - cube.s));
  // One in front, two behind; each takes the side it comes from when it can.
  const crew = free.slice(0, 3).sort((a, b) => b.s - a.s);
  crew.forEach((a, i) => {
    a.cube = cube;
    a.slot = [1, -1, -2.25][i];
    a.state = "sniff";
    a.t = 0;
    a.hold = 0.25 + i * 0.12;
  });
  return true;
}
export function shake(c: Colony): void {
  c.frozen = 0.7;
}

const place = (a: Ant) => (a.cube ? a.cube.s + a.slot * GRIP : a.s);

function walk(c: Colony, a: Ant, i: number): number {
  if (c.frozen > 0 || a.met > 0) return 0;
  // The stop runs down the line, not all at once.
  const go = c.walking ? c.t > i * 0.07 : c.t < 0.1 + ((i * 7) % 5) * 0.13;
  if (!go) return 0;
  for (const b of c.ants) {
    if (b === a || b.state === "fly" || b.state === "away") continue;
    const ahead = (b.s - a.s) * a.dir;
    if (b.dir === a.dir && ahead > 0 && ahead < 1.95 * (a.size + b.size) * 0.5) return 0;
    // Two that meet stop and feel each other with their antennae.
    if (b.dir !== a.dir && ahead > 0.9 && ahead < 1.1 && a.met > -4 && a.met <= -3 && b.met <= -3 && b.state === "march") a.met = b.met = 0.42;
  }
  return a.dir * CRUISE;
}

/** One step. True while anything moves. */
export function stepColony(c: Colony, dt: number): boolean {
  c.t += dt;
  c.spell -= dt;
  c.frozen = Math.max(0, c.frozen - dt);
  if (c.spell <= 0) {
    c.walking = !c.walking;
    c.spell = c.walking ? 3 + c.rng() * 2 : 4.5 + c.rng() * 3.5;
    c.t = 0;
  }
  const end = c.length + 1.2;
  for (const k of c.cubes) {
    k.t += dt;
    if (k.state === "fall") {
      k.vh -= 34 * dt;
      k.h += k.vh * dt;
      if (k.h <= 0) {
        k.h = 0;
        k.vh = k.vh < -4 ? -k.vh * 0.28 : 0;
        if (k.vh === 0) k.state = "lie";
        k.t = 0;
      }
    } else if (k.state === "lie") {
      k.h = Math.max(0, k.h - dt);
      const crew = c.ants.filter((a) => a.cube === k);
      if (crew.length && crew.every((a) => a.state === "ready") && k.t > 0.35) {
        k.state = "carried";
        for (const a of crew) a.state = "carry";
      } else if (!crew.every((a) => a.state === "ready")) k.t = 0;
    } else {
      k.h += (0.1 - k.h) * (1 - Math.exp(-dt * 9));
      const go = k.gift ? c.frozen <= 0 : c.walking && c.frozen <= 0;
      k.s += (k.gift ? HURRY * Math.min(1, k.t * 1.4) : go ? CARRY : 0) * (go ? dt : 0);
      if (k.s > end + 2) k.s = k.gift ? Infinity : -3;
    }
  }
  let moving = c.cubes.some((k) => k.state !== "carried" || k.gift);
  c.ants.forEach((a, i) => {
    const before = a.s;
    a.t += dt;
    a.met = Math.max(-4, a.met - dt);
    let want = 0;
    let quick = 14;
    let face: number = a.dir;
    if (a.state === "march") want = walk(c, a, i);
    else if (a.state === "flee") {
      want = a.v;
      face = Math.sign(a.v) || a.dir;
      if (a.t > a.hold) next(a, "sniff", 0.5 + c.rng() * 0.7);
    } else if (a.state === "sniff") {
      face = Math.sign(a.face) || a.dir;
      if (a.t > a.hold) a.state = a.cube ? "fetch" : "march";
    } else if (a.state === "fetch") {
      const d = place(a) - a.s;
      face = Math.abs(d) > 0.3 ? Math.sign(d) : -Math.sign(a.slot);
      want = clamp(d * 9, -RUN * 0.85, RUN * 0.85);
      quick = 30;
      if (Math.abs(d) < 0.06 && a.cube?.state === "lie") a.state = "ready";
    } else if (a.state === "ready") face = -Math.sign(a.slot);
    else if (a.state === "carry" && a.cube) {
      if (a.cube.s === Infinity) {
        a.cube = null;
        next(a, "march", 0);
        a.s = -1.5 - a.slot;
      } else {
        a.s = place(a);
        a.v = (a.s - before) / dt;
        if (Math.abs(a.v) > 8) a.v = 0;
        want = a.v;
      }
      face = -Math.sign(a.slot);
    } else if (a.state === "fly" && a.t > FLIGHT) next(a, "away", 9 + c.rng() * 6);
    else if (a.state === "away" && a.t > a.hold) {
      a.state = "march";
      a.s = -1.6;
    }
    if (a.state !== "carry" && a.state !== "fly" && a.state !== "away") {
      a.v += (want - a.v) * (1 - Math.exp(-dt * quick));
      if (Math.abs(a.v) < 0.02) a.v = 0;
      a.s += a.v * dt;
      if (a.dir > 0 && a.s > end) a.s = a.winged ? -14 : -1.4;
      if (a.dir < 0 && a.s < -1.4) a.s = end;
      if (a.state === "flee") a.s = clamp(a.s, -1.4, end);
    }
    // Legs: a longer step when it runs; the feet never spin.
    a.phase += clamp((a.v * dt * (Math.sign(a.face) || 1)) / (0.44 + 0.07 * Math.abs(a.v)), -0.2, 0.2);
    const turn = clamp(face - a.face, -dt * 13, dt * 13);
    a.face += turn;
    const busy = a.state === "sniff" || a.state === "ready" || a.met > 0 ? 1 : Math.min(0.45, Math.abs(a.v) * 0.3);
    a.feel += (busy - a.feel) * (1 - Math.exp(-dt * 10));
    if (Math.abs(a.v) > 0.02 || turn !== 0 || a.feel > 0.04 || a.state === "flee" || a.state === "fly" || a.state === "sniff") moving = true;
  });
  c.cubes = c.cubes.filter((k) => k.s !== Infinity);
  return moving;
}
/** Seconds the winged one is in the air. */
export const FLIGHT = 1.9;
function next(a: Ant, state: State, hold: number): void {
  a.state = state;
  a.t = 0;
  a.hold = hold;
}
/** Seconds until the trail wakes by itself. */
export const restLeft = (c: Colony): number => Math.max(0.05, c.spell);
