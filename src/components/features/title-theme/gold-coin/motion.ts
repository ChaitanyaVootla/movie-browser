/**
 * The coin, pure. World: radius 1, floor y = 0, z towards the viewer. Its pose is a lean
 * (how far, towards where), the turn of its picture, and which face is up. Flipped, it lands on
 * its rim and settles as a real one does (Euler's disk): the lower it lies, the faster the
 * point it stands on runs round, until it stops dead.
 */
import { clamp } from "../kit";

/** Half the coin's thickness. */
export const HALF = 0.075;
export type Mat3 = number[];
export interface Coin {
  mode: "rest" | "held" | "air" | "spin";
  /** Seconds in this mode. */
  t: number;
  /** 0 = the dog is up, 1 = the pencil. */
  face: 0 | 1;
  /** The picture's turn, radians. */
  yaw: number;
  /** The lean, radians, and the direction of the low side (0 = right, a quarter turn = towards the viewer). */
  lean: number;
  dir: number;
  /** Extra height over where the lean puts it: the flight and the hops. */
  hop: number;
  /** The pull of the pointer: the lean it wants, as a vector. */
  want: { x: number; z: number };
  tilt: { x: number; z: number; vx: number; vz: number };
  spin: { from: number; time: number; way: 1 | -1; turn: number };
  /** Where and how long ago it struck the wet stone; -1 = still water. */
  ring: { x: number; z: number; t: number };
  /** Rain on the face that is up, 0..1. */
  wet: number;
  left: number;
}
const STEP = 1 / 240;
export const FLIGHT = 0.78;
export const HEIGHT = 1.25;
/** It lands leaning this much. */
export const LANDS = 1.02;
const HALF_TURNS = 3;
const HOPS = [
  [0, 0.2, 0.13],
  [0.2, 0.13, 0.045],
] as const;
export const RING_S = 1.5;
const RUN = 50;

export const createCoin = (): Coin => ({
  mode: "rest", t: 0, face: 0, yaw: -0.1, lean: 0, dir: 1.2, hop: 0,
  want: { x: 0, z: 0 }, tilt: { x: 0, z: 0, vx: 0, vz: 0 },
  spin: { from: 0, time: 1, way: 1, turn: 1 }, ring: { x: 0, z: 0, t: -1 }, wet: 1, left: 0,
});

/** How fast the standing point runs round at this lean, rad/s. */
export const runs = (lean: number): number => Math.sqrt(RUN / Math.sin(clamp(lean, 0.022, 1.5)));
export const leanAt = (from: number, t: number, time: number): number => from * Math.pow(clamp(1 - t / time, 0, 1), 0.46);

function settle(c: Coin, from: number, time: number, way: 1 | -1, upright: number | null): void {
  let turn = 1;
  if (upright !== null) {
    // The picture turns as it must while the rim rolls; a little more or less lets it end the right way up.
    let natural = 0;
    for (let t = 0; t < time; t += STEP) {
      const a = leanAt(from, t, time);
      natural += runs(a) * (1 - Math.cos(a)) * STEP;
    }
    const end = c.yaw + way * natural;
    const goal = upright + Math.round((end - upright) / (2 * Math.PI)) * 2 * Math.PI;
    turn = (goal - c.yaw) / (way * natural);
  }
  Object.assign(c, { mode: "spin", t: 0, lean: from, hop: 0 });
  c.spin = { from, time, way, turn };
}

/** A click: thrown up, over and over. False while it is already in the air or spinning high. */
export function flip(c: Coin): boolean {
  if (c.mode === "air" || (c.mode === "spin" && c.lean > 0.12)) return false;
  Object.assign(c, { mode: "air", t: 0, dir: Math.PI / 2 + (c.face ? -0.35 : 0.3), lean: 0, hop: 0, wet: 0 });
  c.tilt = { x: 0, z: 0, vx: 0, vz: 0 };
  c.want = { x: 0, z: 0 };
  return true;
}
/** The pointer leans on its rim. (0, 0) lets go: it rattles flat. */
export function lean(c: Coin, x: number, z: number): boolean {
  if (c.mode === "air" || (c.mode === "spin" && c.lean > 0.12)) return false;
  if (x === 0 && z === 0) {
    if (c.mode !== "held") return false;
    c.want = { x: 0, z: 0 };
    const by = Math.hypot(c.tilt.x, c.tilt.z);
    if (by > 0.02) {
      c.dir = Math.atan2(c.tilt.z, c.tilt.x);
      settle(c, by, 0.35 + by * 3, c.yaw > 0 ? -1 : 1, null);
    } else Object.assign(c, { mode: "rest", lean: 0 });
    return true;
  }
  if (c.mode !== "held") c.tilt = { x: c.lean * Math.cos(c.dir), z: c.lean * Math.sin(c.dir), vx: 0, vz: 0 };
  c.mode = "held";
  c.want = { x, z };
  return true;
}
function step(c: Coin, settleS: number, random: () => number): boolean {
  c.t += STEP;
  if (c.mode === "air") {
    const s = Math.min(1, c.t / FLIGHT);
    c.lean = (HALF_TURNS * Math.PI + LANDS) * s;
    c.hop = 4 * HEIGHT * s * (1 - s);
    if (s < 1) return true;
    // Three half turns: the other face is up, its picture mirrored about the axis it turned on.
    c.yaw = 2 * c.dir - c.yaw;
    c.yaw -= Math.round(c.yaw / (2 * Math.PI)) * 2 * Math.PI;
    c.face = c.face ? 0 : 1;
    settle(c, LANDS, settleS, c.face ? 1 : -1, (random() - 0.5) * 0.3);
    c.ring = { x: Math.cos(c.dir) * Math.cos(LANDS), z: Math.sin(c.dir) * Math.cos(LANDS), t: 0 };
    return true;
  }
  if (c.mode === "spin") {
    const { from, time, way, turn } = c.spin;
    c.lean = leanAt(from, c.t, time);
    const v = runs(c.lean) * STEP * way;
    c.dir += v;
    c.yaw += v * (1 - Math.cos(c.lean)) * turn;
    c.hop = 0;
    if (from > 0.5) for (const [at, long, high] of HOPS) if (c.t >= at && c.t < at + long) c.hop = (4 * high * (c.t - at) * (at + long - c.t)) / (long * long);
    if (c.t < time) return true;
    Object.assign(c, { mode: "rest", lean: 0, hop: 0, t: 0 });
    return true;
  }
  if (c.mode === "held") {
    const w = 15;
    for (const [p, v, to] of [["x", "vx", c.want.x], ["z", "vz", c.want.z]] as const) {
      c.tilt[v] += (w * w * (to - c.tilt[p]) - 1.7 * w * c.tilt[v]) * STEP;
      c.tilt[p] += c.tilt[v] * STEP;
    }
    c.lean = Math.hypot(c.tilt.x, c.tilt.z);
    c.dir = Math.atan2(c.tilt.z, c.tilt.x);
    return Math.hypot(c.tilt.vx, c.tilt.vz) > 0.002 || Math.hypot(c.want.x - c.tilt.x, c.want.z - c.tilt.z) > 0.0008;
  }
  return false;
}
/** Returns true while anything moves. */
export function stepCoin(c: Coin, dt: number, settleS = 2.5, random: () => number = Math.random): boolean {
  let moving = false;
  c.left += Math.min(dt, 0.05);
  while (c.left >= STEP) {
    c.left -= STEP;
    moving = step(c, settleS, random) || moving;
  }
  if (c.ring.t >= 0) {
    c.ring.t += dt;
    if (c.ring.t > RING_S) c.ring.t = -1;
    moving = true;
  }
  if (c.wet < 1 && c.mode !== "air" && c.lean < 0.3) {
    c.wet = Math.min(1, c.wet + dt / 5);
    moving = true;
  }
  return moving;
}
const mul = (a: Mat3, b: Mat3): Mat3 => [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]));
const about = (y: number): Mat3 => [Math.cos(y), 0, -Math.sin(y), 0, 1, 0, Math.sin(y), 0, Math.cos(y)];

/** Coin to world, row-major (= what the shader wants as a column-major world to coin matrix), and the middle's height. */
export function poseOf(c: Coin): { m: Mat3; y: number } {
  const [s, k] = [Math.sin(c.lean), Math.cos(c.lean)];
  const over: Mat3 = [k, s, 0, -s, k, 0, 0, 0, 1];
  const up: Mat3 = c.face ? [-1, 0, 0, 0, -1, 0, 0, 0, 1] : [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const m = mul(mul(mul(about(c.dir), over), about(c.yaw - c.dir)), up);
  // It stands on its lowest point; thrown, the floor lets go of it smoothly.
  return { m, y: Math.abs(s) + HALF * Math.abs(k) + c.hop };
}
