/** The tablets: they lie on the counter, hop into the glass, sink, dance on their own bubbles and are gone. Units of the glass, y up. */
import type { Rng } from "../kit";
import { GRAVITY } from "./beads.glsl";
import { FLOOR, HEIGHT, LEVEL, inner } from "./shape";

export const RADIUS = 0.32;
export const THICK = 0.072;

export type Vec = [number, number, number];
export type Mode = "lie" | "ready" | "air" | "water" | "roll" | "gone";

export interface Tablet {
  mode: Mode;
  /** In the glass's own space once it is in the water, else on the counter (0 = under the glass at home). */
  p: Vec;
  v: Vec;
  /** Its axis. */
  n: Vec;
  r: number;
  h: number;
  /** Its place on the counter. */
  home: { p: Vec; n: Vec };
  t: number;
  wait: number;
  /** Flight: which way it turns, how fast, and where to. */
  turn: number;
  spin: number;
  goal: Vec;
  /** It meets the rim first. */
  rim: boolean;
  /** Its place on the bottom of the glass. */
  slot: Vec;
  life: number;
  seed: number;
}

/** A careless little heap: seven flat ones, five on top of them. Side -1 is left of the glass. */
const HEAP: readonly (readonly [x: number, z: number, y: number, leanX: number, leanZ: number])[] = [
  [1.62, 0.12, 0, 0, 0], [2.2, -0.42, 0, 0, 0], [2.36, 0.4, 0, 0, 0], [1.74, -0.72, 0, 0, 0], [2.96, -0.08, 0, 0, 0], [2.98, 0.74, 0, 0, 0], [3.5, -0.62, 0, 0, 0],
  [1.98, -0.12, 0.165, 0.05, -0.06], [2.62, 0.16, 0.17, -0.06, 0.08], [2.06, -0.62, 0.18, 0.1, 0.05], [2.3, 0.02, 0.33, 0.16, 0.12], [3.24, 0.36, 0.2, -0.3, 0.16],
];

const unit = (v: Vec): Vec => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** `room`: how far from the glass the last of them may lie. */
export function createHeap(side: -1 | 1, random: Rng, room: number): Tablet[] {
  return HEAP.map(([x, z, y, a, b]) => {
    const near = Math.min(1, (room - RADIUS - 1.52) / (3.5 - 1.62));
    const p: Vec = [side * (1.52 + (x - 1.62) * near), THICK + y * (THICK / 0.08), z * (1.25 - 0.25 * near)];
    const n = unit([a * side, 1, b]);
    return { mode: "lie", p: [...p], v: [0, 0, 0], n: [...n], r: RADIUS, h: THICK, home: { p, n }, t: 0, wait: 0, turn: 0, spin: 0, goal: [0, 0, 0], rim: false, slot: [0, 0, 0], life: 8, seed: random() };
  });
}

/** Speed that takes it from `a` to `b` in `time`. */
export const throwTo = (a: Vec, b: Vec, time: number): Vec => [(b[0] - a[0]) / time, (b[1] - a[1]) / time + (GRAVITY * time) / 2, (b[2] - a[2]) / time];

export function hop(t: Tablet, wait: number, o: { rim?: boolean; slot: Vec; life: number }, random: Rng): void {
  t.mode = "ready";
  t.t = 0;
  t.wait = wait;
  t.rim = o.rim ?? false;
  t.slot = o.slot;
  t.life = o.life;
  const side = Math.sign(t.p[0]) || -1;
  t.goal = t.rim ? [side * (inner(HEIGHT) + 0.03), HEIGHT + THICK, 0.1] : [(random() - 0.5) * 0.5, LEVEL, (random() - 0.5) * 0.4];
  t.spin = -side * (1.6 + 1.1 * random()) * Math.PI * 2;
}

/** From the counter to the water, or to the rim and from there. `rise` is where the water stands. Returns what happened. */
export function stepAir(t: Tablet, dt: number, glass: { x: number; lift: number }, rise: number): "splash" | "rim" | null {
  if (t.mode === "ready") {
    t.t += dt;
    const k = Math.min(1, Math.max(0, t.t - t.wait) / 0.24);
    // It ducks, one edge first, then it goes.
    const lean = Math.sin(k * Math.PI * 0.5) * 0.38 * Math.sign(t.spin);
    t.n = unit([t.home.n[0] - lean, 1, t.home.n[2]]);
    t.p[1] = t.home.p[1] + Math.abs(lean) * t.r * 0.8 * k;
    if (k < 1) return null;
    t.mode = "air";
    t.t = 0;
    t.turn = Math.atan2(-t.n[0], t.n[1]);
    t.v = throwTo(t.p, [t.goal[0] + glass.x, t.goal[1] + glass.lift, t.goal[2]], t.rim ? 1.08 : 1.16);
    return null;
  }
  t.t += dt;
  t.v[1] -= GRAVITY * dt;
  for (let i = 0; i < 3; i++) t.p[i] += t.v[i] * dt;
  t.turn += t.spin * dt;
  t.n = unit([-Math.sin(t.turn), Math.cos(t.turn), 0.28 + 0.1 * Math.sin(t.turn * 0.7)]);
  if (t.rim && t.v[1] < 0 && t.p[1] <= HEIGHT + glass.lift + t.h) {
    t.rim = false;
    t.goal = [0.12 * Math.sign(-t.goal[0]), LEVEL, 0.05];
    t.v = throwTo(t.p, [t.goal[0] + glass.x, t.goal[1] + glass.lift, t.goal[2]], 0.92);
    t.spin *= -0.7;
    return "rim";
  }
  if (t.v[1] < 0 && t.p[1] <= rise + glass.lift) {
    t.mode = "water";
    t.p = [Math.max(-0.45, Math.min(0.45, t.p[0] - glass.x)), rise, t.p[2]];
    t.v = [t.v[0] * 0.2, t.v[1] * 0.42, t.v[2] * 0.2];
    t.t = 0;
    t.wait = 0;
    return "splash";
  }
  return null;
}

/** How large it still is, 1..0. */
export const left = (t: Tablet): number => t.r / RADIUS;

/** One step under water. `slope` is how the water leans, `others` push it aside. */
export function stepWater(t: Tablet, dt: number, clock: number, slope: number, rise: number, others: readonly Tablet[]): void {
  t.t += dt;
  const k = Math.max(0, 1 - t.t / t.life);
  t.r = RADIUS * Math.pow(k, 0.55);
  t.h = THICK * (0.35 + 0.65 * Math.pow(k, 0.6));
  if (k <= 0.004) {
    t.mode = "gone";
    return;
  }
  const s = t.seed * 40;
  const bed = FLOOR + t.h + t.slot[1];
  const small = Math.min(1, Math.max(0, (0.62 - left(t)) / 0.3));
  if (small > 0) {
    // Its own bubbles carry it up; there it swims and turns until it is gone.
    const top = rise - 0.05 - t.r * 0.35;
    const up = top - t.p[1];
    t.v[1] += (Math.min(1.15, up * 2.2) * small - t.v[1]) * Math.min(1, dt * 3);
    t.v[0] += (Math.sin(clock * 1.7 + s) * 0.34 - slope * 1.4 - t.v[0] - t.p[0] * 0.5) * dt * 2.4;
    t.v[2] += (Math.cos(clock * 1.3 + s) * 0.34 - t.v[2] - t.p[2] * 0.5) * dt * 2.4;
    const roll = clock * (1.5 + t.seed) + s;
    const lie = Math.min(1, Math.max(0, 1 - up * 1.6));
    turnTo(t, unit([Math.sin(roll) * (1 - lie * 0.75), 0.5 + lie, Math.cos(roll * 0.8) * (1 - lie * 0.75)]), dt * 3.2);
  } else if (t.p[1] > bed + 0.03 && t.wait === 0) {
    // A coin in water: it slips to one side and to the other.
    const w = t.t * 4.6 + s;
    t.v[1] += (-1.75 + 0.55 * Math.cos(2 * w) - t.v[1]) * Math.min(1, dt * 4.5);
    t.v[0] += (Math.cos(w) * 0.95 - (t.p[0] - t.slot[0]) * 1.4 - slope * 2 - t.v[0]) * Math.min(1, dt * 5);
    t.v[2] += (Math.sin(w * 0.8) * 0.4 - (t.p[2] - t.slot[2]) * 1.4 - t.v[2]) * Math.min(1, dt * 5);
    turnTo(t, unit([-Math.cos(w) * 0.62, 1, 0.34 * Math.sin(w * 0.8) + 0.2]), dt * 7);
  } else {
    // On the bottom: never still, it rides on what it gives off.
    t.wait = 1;
    const jig = 0.55 + 0.45 * Math.sin(clock * 1.1 + s);
    const bob = Math.max(0, Math.sin(clock * 5.3 + s) * 0.05 + Math.sin(clock * 8.1 + s * 2) * 0.03) * (0.6 + jig);
    t.v[1] += ((bed + bob - t.p[1]) * 26 - t.v[1] * 5) * dt;
    t.v[0] += ((t.slot[0] + 0.14 * Math.sin(clock * 0.9 + s) - slope * 0.55 - t.p[0]) * 9 - t.v[0] * 3.2) * dt;
    t.v[2] += ((t.slot[2] + 0.1 * Math.cos(clock * 0.7 + s) - t.p[2]) * 9 - t.v[2] * 3.2) * dt;
    turnTo(t, unit([0.2 * Math.sin(clock * 4.7 + s) + 0.12 * Math.sin(clock * 9.1) - slope * 0.4, 1, 0.24 + 0.16 * Math.cos(clock * 4.1 + s)]), dt * 6);
  }
  for (let i = 0; i < 3; i++) t.p[i] += t.v[i] * dt;
  for (const o of others) {
    if (o === t || o.mode !== "water" || Math.abs(o.p[1] - t.p[1]) > (o.h + t.h) * 1.1) continue;
    const [dx, dz] = [t.p[0] - o.p[0], t.p[2] - o.p[2]];
    const d = Math.hypot(dx, dz) || 0.01;
    const deep = (t.r + o.r) * 0.92 - d;
    if (deep > 0) {
      t.p[0] += (dx / d) * deep * 0.12;
      t.p[2] += (dz / d) * deep * 0.12;
      if (t.p[1] > o.p[1]) t.p[1] += Math.min(0.02, deep * 0.1);
    }
  }
  const wall = Math.max(0.02, inner(Math.max(0, t.p[1])) - 0.05 - t.r * (0.55 + 0.45 * Math.abs(t.n[1])));
  const r = Math.hypot(t.p[0], t.p[2]);
  if (r > wall) {
    t.p[0] *= wall / r;
    t.p[2] *= wall / r;
  }
  const least = FLOOR + t.h * Math.abs(t.n[1]) + t.r * Math.sqrt(Math.max(0, 1 - t.n[1] ** 2)) * 0.9;
  if (t.p[1] < least) {
    t.p[1] = least;
    t.v[1] = Math.max(0, t.v[1]);
  }
}

function turnTo(t: Tablet, to: Vec, k: number): void {
  const f = 1 - Math.exp(-k);
  t.n = unit([t.n[0] + (to[0] - t.n[0]) * f, t.n[1] + (to[1] - t.n[1]) * f, t.n[2] + (to[2] - t.n[2]) * f]);
}

/** The next round: they come rolling on their edge out of the dark, fall over and lie. */
export function rollIn(t: Tablet, wait: number, from: number): void {
  Object.assign(t, { mode: "roll", t: 0, wait, r: RADIUS, h: THICK, turn: from, p: [from, RADIUS, t.home.p[2]] as Vec, n: [0, 0, 1] as Vec });
}

const ROLL = 1.25;
const FALL = 0.5;

export function stepRoll(t: Tablet, dt: number): void {
  t.t += dt;
  const k = Math.min(1, Math.max(0, t.t - t.wait) / ROLL);
  const [x, y, z] = t.home.p;
  t.p[0] = t.turn + (x - t.turn) * (1 - (1 - k) ** 2.2);
  const f = Math.min(1, Math.max(0, t.t - t.wait - ROLL * 0.86) / FALL);
  // Over it goes, and rings a little on its edge.
  const ring = f < 0.62 ? (f / 0.62) ** 2.2 : 1 - 0.13 * Math.sin(((f - 0.62) / 0.38) * Math.PI * 2.5) * (1 - f);
  const a = (1 - ring) * Math.PI * 0.5;
  t.n = unit([t.home.n[0] * ring, Math.cos(a), Math.sin(a) + t.home.n[2] * ring]);
  t.p[1] = y * ring + Math.abs(Math.sin(a)) * RADIUS + THICK * (1 - ring) * 0;
  t.p[2] = z;
  if (f < 1) return;
  t.mode = "lie";
  t.p = [x, y, z];
  t.n = [...t.home.n];
}
