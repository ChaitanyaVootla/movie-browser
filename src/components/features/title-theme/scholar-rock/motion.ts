/**
 * The flood and the rock, pure. World units: the stand's foot is y = 0. The water comes up brown
 * and quick, stands a moment, and goes down as the street drains. The rock weighs what a rock
 * weighs, and floats anyway: it leaves its seat, turns a little, knocks against something, and is
 * put back exactly where it was.
 */
import { clamp, smoothstep } from "../kit";

/** The top of the stand, where the rock sits. */
export const SEAT = 0.3;
/** How deep the rock hangs in the water when it floats. */
export const DRAUGHT = 0.21;
export const TOP = 0.86;
export const FLOOD = { rise: 1.35, stand: 1.25, drain: 1.5 } as const;
export const FLOOD_S = FLOOD.rise + FLOOD.stand + FLOOD.drain;
/** The mud line washes off in the rain. */
export const MUD_S = 16;

export interface Rock {
  /** Seconds since the water started to come; -1 = dry. */
  t: number;
  water: number;
  lift: number;
  vy: number;
  x: number;
  vx: number;
  yaw: number;
  vyaw: number;
  roll: number;
  vroll: number;
  /** Which way this flood pushes. */
  way: 1 | -1;
  /** Highest the water stood, and how fresh its mud line is, 0..1. */
  tide: number;
  mud: number;
  knocks: number;
}
export const createRock = (): Rock => ({ t: -1, water: 0, lift: 0, vy: 0, x: 0, vx: 0, yaw: 0, vyaw: 0, roll: 0, vroll: 0, way: 1, tide: 0, mud: 0, knocks: 0 });

export function flood(r: Rock): boolean {
  if (r.t >= 0) return false;
  r.t = 0;
  r.way = r.way === 1 ? -1 : 1;
  r.knocks = 0;
  r.tide = 0;
  return true;
}
export function waterAt(t: number, top = TOP): number {
  if (t < 0 || t >= FLOOD_S) return 0;
  const up = smoothstep(0, FLOOD.rise, t);
  const k = clamp((t - FLOOD.rise - FLOOD.stand) / FLOOD.drain, 0, 1);
  return top * up * (1 - k * k * (2.2 - 1.2 * k)) + 0.012 * up * (1 - k) * Math.sin(t * 5.1);
}
const STEP = 1 / 120;
const WALL = 0.085;
function step(r: Rock, top: number): void {
  r.t += STEP;
  r.water = waterAt(r.t, top);
  if (r.water > r.tide) {
    r.tide = r.water;
    r.mud = 1;
  }
  // Up like a cork held back, down with the water; the seat stops it without a bounce.
  const want = Math.max(0, r.water - DRAUGHT - SEAT + 0.018 * Math.sin(r.t * 4.3));
  r.vy += (70 * (want - r.lift) - 9 * r.vy) * STEP;
  r.lift += r.vy * STEP;
  if (r.lift < 0) {
    r.lift = 0;
    r.vy = 0;
  }
  const free = smoothstep(0.015, 0.09, r.lift);
  const push = 0.62 * r.way * (r.t < FLOOD.rise + 0.75 * FLOOD.stand ? 1 : -0.7);
  r.vx += (free * push - (1.1 + 30 * (1 - free)) * r.vx - 150 * (1 - free) * r.x) * STEP;
  r.x += r.vx * STEP;
  // It turns home while it still floats, so the seat has little left to straighten.
  const home = smoothstep(FLOOD.rise + 0.35 * FLOOD.stand, FLOOD.rise + 0.9 * FLOOD.stand, r.t);
  r.vyaw += (free * (1 - home) * 1.5 * r.way * Math.cos(r.t * 1.7) - (1.4 + 5 * home + 26 * (1 - free)) * r.vyaw - (1.2 + 14 * home + 140 * (1 - free)) * r.yaw) * STEP;
  r.yaw += r.vyaw * STEP;
  r.vroll += (free * 0.9 * Math.sin(r.t * 3.4) * r.way - (1.9 + 26 * (1 - free)) * r.vroll - (11 + 140 * (1 - free)) * r.roll) * STEP;
  r.roll += r.vroll * STEP;
  if (Math.abs(r.x) > WALL && r.x * r.vx > 0) {
    // The knock.
    if (Math.abs(r.vx) > 0.08) r.knocks++;
    r.vroll += clamp(r.vx * 5, -0.8, 0.8);
    r.vyaw -= r.vx * 1.6;
    r.vx *= -0.45;
    r.x = Math.sign(r.x) * WALL;
  }
  if (r.t >= FLOOD_S) Object.assign(r, { t: -1, water: 0, lift: 0, vy: 0, x: 0, vx: 0, yaw: 0, vyaw: 0, roll: 0, vroll: 0 });
}
/** Returns true while there is water. The mud line fades on its own clock (`wash`). */
export function stepRock(r: Rock, dt: number, top = TOP): boolean {
  if (r.t < 0) return false;
  for (let left = Math.min(dt, 0.05); left > 1e-6 && r.t >= 0; left -= STEP) step(r, top);
  return true;
}
/** Rain on the mud line. Returns true while any is left. */
export function wash(r: Rock, dt: number): boolean {
  r.mud = Math.max(0, r.mud - dt / MUD_S);
  return r.mud > 0;
}
