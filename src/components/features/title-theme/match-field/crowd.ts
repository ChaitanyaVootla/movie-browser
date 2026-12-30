/**
 * The crowd as it burns: every match has its own flame, char, bend, glow and smoke, and heats the ones near it until they
 * catch. The wave is nothing but that: quick where they stand close, slow at a gap, sometimes past one. Pure.
 */
import { clamp, createRng, smoothstep, type Rng } from "../kit";
import type { Stick } from "./layout";

export const FRESH = 0;
export const BURNING = 1;
export const SPENT = 2;
export const SINKING = 3;
export const RISING = 4;

/** A head hisses for a moment only: the small ones 80 ms, the biggest 150 (s). */
export const FLARE = 0.15;
/** How long after the fire the last tip goes out (s). */
export const LAST = 3.5;
export const hissLasts = (size: number): number => 0.08 + 0.07 * size;
/** Heat reaches this far (match lengths). */
const REACH = 0.72;
const MOST_NEAR = 12;
/** How fast a neighbour is heated: sets the speed of the wave. */
const HEAT = 8;

/** Matches lit together. `left`: how many more may catch from them (the field's own small fires go out again). */
export interface Kin {
  left: number;
}
export interface Crowd {
  sticks: readonly Stick[];
  n: number;
  mode: Uint8Array;
  /** Seconds since it caught, and how long it burns. */
  age: Float32Array;
  life: Float32Array;
  heat: Float32Array;
  need: Float32Array;
  /** Share of the stick burnt black, from the top. */
  front: Float32Array;
  flame: Float32Array;
  /** How far through its hiss a head is (0 = it does not), and how big that one is, 0..1: most are small, no two alike. */
  flare: Float32Array;
  hiss: Float32Array;
  glow: Float32Array;
  ash: Float32Array;
  curl: Float32Array;
  bend: Float32Array;
  /** How far it leans over from the ground once burnt (rad), and how far it has got: some come to rest on a neighbour. */
  drop: Float32Array;
  fall: Float32Array;
  /** 0 = no smoke, else how far its thread is (to 1). */
  smoke: Float32Array;
  /** 1 = stands, 0 = in the ground. */
  rise: Float32Array;
  /** How far the hand would have it lean. */
  want: Float32Array;
  /** When after the fire its tip goes out (s): many soon, the last ones alone. */
  out: Float32Array;
  wait: Float32Array;
  lean: Float32Array;
  speed: Float32Array;
  /** Wind over it, -1..1, and how it dies down. */
  gust: Float32Array;
  kin: (Kin | null)[];
  near: Int16Array;
  nearBy: Float32Array;
  /** Heads on the screen (px). */
  hx: Float32Array;
  hy: Float32Array;
  /** Heads that have just begun to hiss, the big ones: they throw sparks. */
  loud: number[];
  rng: Rng;
  /** Matches that may still catch now: they do so one after another, never all at once. */
  tokens: number;
  rate: number;
  burning: number;
  spent: number;
  smoking: number;
  glowing: number;
  moving: number;
  /** Stirred by the pointer or by fire: the springs run. */
  stir: number;
  /** Which half of the matches heats its neighbours in this step. */
  turn: number;
}

const list = (n: number) => new Float32Array(n);

export function createCrowd(sticks: readonly Stick[], seed: number): Crowd {
  const n = sticks.length;
  const rng = createRng(seed ^ 0x5bd1);
  const c: Crowd = {
    sticks, n, rng, loud: [],
    mode: new Uint8Array(n), age: list(n), life: list(n), heat: list(n), need: list(n), front: list(n), flame: list(n), flare: list(n), hiss: list(n), drop: list(n), fall: list(n), glow: list(n), ash: list(n),
    curl: list(n), bend: list(n), smoke: list(n), rise: list(n).fill(1), want: list(n), out: Float32Array.from(sticks, (k) => LAST * 0.97 * ((k.seed * 7.31) % 1) ** 1.25), wait: list(n), lean: list(n), speed: list(n), gust: list(n),
    kin: new Array<Kin | null>(n).fill(null), near: new Int16Array(n * MOST_NEAR).fill(-1), nearBy: list(n * MOST_NEAR), hx: list(n), hy: list(n),
    tokens: 0, rate: Math.max(50, n / 3.8), burning: 0, spent: 0, smoking: 0, glowing: 0, moving: 0, stir: 0, turn: 0,
  };
  for (let i = 0; i < n; i++) {
    const p = sticks[i];
    c.hx[i] = p.x + p.slant * p.up * p.tall;
    c.hy[i] = p.y - p.up * p.tall * 0.93;
    newLife(c, i);
    const close: [number, number][] = [];
    for (let j = 0; j < n; j++) {
      const d = Math.hypot(sticks[j].gx - p.gx, sticks[j].gz - p.gz);
      if (j !== i && d < REACH) close.push([d, j]);
    }
    close.sort((a, b) => a[0] - b[0]).slice(0, MOST_NEAR).forEach(([d, j], k) => {
      c.near[i * MOST_NEAR + k] = j;
      c.nearBy[i * MOST_NEAR + k] = Math.min(1.5, (0.32 / d) ** 2.2);
    });
  }
  return c;
}

/** A fresh match in this place, a little different from the one before. */
function newLife(c: Crowd, i: number): void {
  const { rng } = c;
  c.mode[i] = FRESH;
  for (const a of [c.age, c.heat, c.front, c.flame, c.flare, c.glow, c.ash, c.curl, c.smoke, c.fall]) a[i] = 0;
  c.life[i] = 1.5 + rng() ** 1.4 * 1.7;
  c.need[i] = 0.55 + rng() ** 2 * 1.5;
  const way = rng() < 0.5 ? -1 : 1;
  c.bend[i] = way * (0.3 + rng() * 1.5);
  c.hiss[i] = rng() < 0.62 ? rng() * 0.12 : 0.2 + rng() ** 2 * 0.8;
  c.drop[i] = rng() < 0.17 ? way * (0.28 + rng() * 0.42) : 0;
  c.kin[i] = null;
}

export const canCatch = (c: Crowd, i: number): boolean => c.mode[i] === FRESH || (c.mode[i] === SPENT && c.front[i] < 0.34 && c.age[i] > 0.7);

/** It catches, if one may catch now. `calm`: how little it hisses, 0..1. */
export function light(c: Crowd, i: number, kin: Kin, force = false): boolean {
  if (!canCatch(c, i) || (!force && (c.tokens < 1 || kin.left <= 0))) return false;
  const again = c.mode[i] === SPENT;
  if (!force) c.tokens--;
  kin.left--;
  c.mode[i] = BURNING;
  // One that was blown out has no head left: it takes up its flame without the hiss.
  c.age[i] = again ? FLARE : 0;
  c.heat[i] = 0;
  c.smoke[i] = 0;
  c.kin[i] = kin;
  if (!again && c.hiss[i] > 0.45) c.loud.push(i);
  return true;
}

/** The flame goes: a thread of smoke, and the wood glows on. */
export function putOut(c: Crowd, i: number): void {
  if (c.mode[i] !== BURNING) return;
  c.mode[i] = SPENT;
  c.age[i] = 0;
  c.flame[i] = c.flare[i] = 0;
  // Each one of a few smokes; of hundreds only some do, or the field would stand in fog.
  c.smoke[i] = c.burning < 24 || c.rng() < 0.13 ? 0.001 : 0;
  c.need[i] = 1.6 + c.rng();
}

/** They sink away and fresh ones push up, the far rows first. */
export function renew(c: Crowd, all = true): void {
  const far = c.sticks[0]?.gz ?? 0;
  for (let i = 0; i < c.n; i++) {
    if (c.mode[i] === BURNING && all) putOut(c, i);
    if (c.mode[i] !== SPENT && !(all && c.front[i] > 0)) continue;
    if (c.mode[i] === SINKING || c.mode[i] === RISING) continue;
    c.mode[i] = SINKING;
    c.wait[i] = (far - c.sticks[i].gz) * 0.24 + c.rng() * 0.22;
  }
}

/** How firmly the wood stands; the springs of the crowd. */
const STIFF = 130;
const DAMP = 13;

/**
 * One step. `push` is how far the hand wants each one to lean (rad); `slow` makes everything burn like candles. `tips`: how the
 * glowing tips are kept: null = each cools for itself, else they glow on while the fire is still about (0) and then, that many
 * seconds after it, go out one by one.
 */
export function stepCrowd(c: Crowd, dt: number, push: Float32Array | null, slow = false, tips: number | null = null): void {
  c.tokens = Math.min(5, c.tokens + dt * c.rate * (slow ? 1.7 : 1));
  let [burning, spent, smoking, glowing, moving, stir] = [0, 0, 0, 0, 0, 0];
  // Burning, cooling and curling are slow: every match has its turn at every other step. Only what leans or rises goes on at each.
  const turn = (c.turn ^= 1);
  const two = dt * 2;
  const calm = Math.exp(-dt * 2.4);
  const bending = 1 - Math.exp(-two * 1.5);
  const { n, mode, lean, speed, gust, smoke, glow, front, curl, drop, fall } = c;
  for (let i = 0; i < n; i++) {
    const m = mode[i];
    // Most stand there and nothing happens to them.
    const want = push ? push[i] : 0;
    if (m === FRESH && want === 0 && lean[i] === 0 && speed[i] === 0 && gust[i] === 0) continue;
    const mine = (i & 1) === turn;
    if (m === BURNING) {
      burning++;
      if (mine) burn(c, i, two, slow);
    } else if (m === SPENT) {
      spent++;
      if (mine) coolDown(c, i, two, tips);
      if (glow[i] > 0) glowing++;
    } else if (m === SINKING || m === RISING) {
      moving++;
      if ((c.wait[i] -= dt) <= 0) sinkOrRise(c, i, dt);
    }
    if (smoke[i] > 0) {
      smoking++;
      if (mine && (smoke[i] += two / 3.1) >= 1) smoke[i] = 0;
    }
    if (mine && front[i] > 0) {
      if (drop[i] !== 0 && front[i] > 0.42 && m !== RISING) fall[i] += (drop[i] - fall[i]) * (1 - Math.exp(-two * (0.4 + 9 * Math.abs(fall[i]))));
      curl[i] += (c.bend[i] * smoothstep(0.12, 0.9, front[i]) - curl[i]) * bending;
    }
    if (gust[i] !== 0) gust[i] = Math.abs(gust[i]) < 0.004 ? 0 : gust[i] * calm;
    if (want !== 0 || lean[i] !== 0 || speed[i] !== 0) {
      speed[i] += ((want - lean[i]) * STIFF - speed[i] * DAMP) * dt;
      lean[i] += speed[i] * dt;
      if (want === 0 && Math.abs(lean[i]) < 0.0015 && Math.abs(speed[i]) < 0.01) lean[i] = speed[i] = 0;
      else if (Math.abs(speed[i]) > 0.012 || want !== 0) stir++;
    }
  }
  Object.assign(c, { burning, spent, smoking, glowing, moving, stir });
}

function burn(c: Crowd, i: number, dt: number, slow: boolean): void {
  const t = (c.age[i] += dt);
  const left = c.life[i] - t;
  const lasts = hissLasts(c.hiss[i]);
  c.flare[i] = t < lasts && !slow ? t / lasts : 0;
  c.flame[i] = smoothstep(0.05, 0.42, t) * (slow ? 0.82 : 0.25 + 0.75 * smoothstep(0, 0.7, left));
  c.front[i] = Math.min(0.96, c.front[i] + dt * c.flame[i] * (slow ? 0.05 : 0.3) + (t < 0.5 ? dt * 0.2 : 0));
  c.glow[i] += (1 - c.glow[i]) * (1 - Math.exp(-dt * 7));
  if (left <= 0 && !slow) putOut(c, i);
  else if (t > 0.14) spread(c, i, dt, slow);
}

function coolDown(c: Crowd, i: number, dt: number, tips: number | null): void {
  c.age[i] += dt;
  const [seed, hot] = [c.sticks[i].seed, c.glow[i]];
  let g = hot;
  if (tips === null) g = hot < 0.01 ? 0 : hot * Math.exp(-dt * (0.13 + 0.24 * seed)) - dt * 0.012;
  else if (tips < c.out[i]) g += (0.62 + 0.3 * seed - hot) * (1 - Math.exp(-dt * 1.4));
  else g = hot < 0.02 ? 0 : hot * Math.exp(-dt * 7);
  c.glow[i] = Math.max(0, g);
  c.ash[i] = Math.min(1, c.ash[i] + dt * 0.16 * (1 - c.glow[i]));
}

function spread(c: Crowd, i: number, dt: number, slow: boolean): void {
  const kin = c.kin[i];
  if (!kin || kin.left <= 0 || slow) return;
  const hot = dt * HEAT * (0.3 + 0.7 * c.flame[i] + 0.5 * c.hiss[i] * (c.flare[i] > 0 ? 1 : 0));
  for (let k = i * MOST_NEAR; k < (i + 1) * MOST_NEAR; k++) {
    const j = c.near[k];
    if (j < 0) return;
    if (!canCatch(c, j)) continue;
    // The draught carries the heat along.
    const along = clamp(c.gust[i] * (c.sticks[j].gx - c.sticks[i].gx) * 3, -0.6, 1.2);
    c.heat[j] += hot * c.nearBy[k] * (1 + along);
    if (c.heat[j] > c.need[j]) light(c, j, kin);
  }
}

/** How long one takes to sink away, and to push up. */
const SINK = 0.42;
const PUSH = 0.6;
function sinkOrRise(c: Crowd, i: number, dt: number): void {
  if (c.mode[i] === SINKING) {
    c.rise[i] -= dt / SINK;
    if (c.rise[i] > 0) return;
    newLife(c, i);
    c.mode[i] = RISING;
    c.rise[i] = 0;
    c.age[i] = 0;
    return;
  }
  const t = Math.min(1, (c.age[i] += dt) / PUSH);
  // Pushed up a little too far, and back.
  const u = t - 1;
  c.rise[i] = 1 + 2.3 * u * u * u + 1.3 * u * u;
  if (t < 1) return;
  c.rise[i] = 1;
  c.age[i] = 0;
  c.mode[i] = FRESH;
}

export const quiet = (c: Crowd): boolean => c.burning + c.smoking + c.glowing + c.moving + c.stir === 0;

/** Share of the crowd that has burnt or burns. */
export function burnt(c: Crowd): number {
  let k = 0;
  for (let i = 0; i < c.n; i++) if (c.mode[i] === SPENT || c.mode[i] === BURNING) k++;
  return c.n ? k / c.n : 0;
}

/** The match meant by a point on the page: its head or upper half; those in front first. -1 = none within `reach` px. */
export function matchAt(c: Crowd, x: number, y: number, reach: number, only: (i: number) => boolean = (i) => canCatch(c, i)): number {
  let best = -1;
  let least = reach;
  for (let i = 0; i < c.n; i++) {
    if (!only(i)) continue;
    const p = c.sticks[i];
    const below = clamp((y - c.hy[i]) / (p.up * 0.6), 0, 1);
    const d = Math.hypot(x - (c.hx[i] - p.slant * p.up * 0.6 * below), y - (c.hy[i] + p.up * 0.6 * below)) - (i / c.n) * 5;
    if (d < least) [least, best] = [d, i];
  }
  return best;
}
