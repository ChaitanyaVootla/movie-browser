/** What happens: growing, opening, falling petals, the hand, and the three goes. Knows nothing of the page or the GPU. */
import { clamp, createRng, ledgeLevel, lerp, smoothstep } from "../kit";
import { fly, hollow, type Flier } from "./fall";
import type { Scene } from "./layout";
import { fromPage, onPage } from "./light";
import { bornAt, createSway, grownOf, push, stepSway, type Sway } from "./sway";
import { growPlant, pointOn, type Plant } from "./plant";
import { centre, meanLean, openOf } from "./rose";
import { around, between, byVector, dot, partWay, plus, size, sub, times, turn, type Quat, type Vec3 } from "./turn";
import { NODES } from "./wood.glsl";

export interface Bloom {
  /** How far open it is, where it wants to be, how fast it moves. */
  open: number;
  aim: number;
  speed: number;
  /** Size against its own full size: buds swell when they open. */
  swell: number;
  swellTo: number;
  /** Per petal: how grown 0..1, and when it starts to grow again. */
  grown: Float32Array;
  back: Float32Array;
}
export interface Speck {
  at: Vec3;
  v: Vec3;
  size: number;
  life: number;
  span: number;
  /** 0 gold dust, 1 dew. */
  kind: 0 | 1;
}
export interface Hold {
  on: "flower" | "stem" | "petal";
  index: number;
  /** From the thing to the hand when it was taken. */
  off: Vec3;
  x: number;
  y: number;
  vx: number;
  vy: number;
  flier: Flier | null;
}
export interface Game {
  l: Scene;
  plant: Plant;
  sway: Sway;
  eye: Vec3;
  blooms: Bloom[];
  fliers: Flier[];
  specks: Speck[];
  hold: Hold | null;
  time: number;
  goes: number;
  busy: boolean;
  /** Petals have come or gone since the last frame. */
  petalsNew: boolean;
  /** Gold: since when, from where; null when there is none. */
  gold: { at: Vec3; t: number; reach: number; let: boolean[] } | null;
  nextIdle: number;
  idles: number;
  nextTear: number;
  todo: { at: number; run: () => void }[];
  tops: Float32Array | null;
  rng: () => number;
  every: number;
}

export const MAX_FLIERS = 44;
const HOLD_GOLD = 2.1;
const GROW = 2.5;

export function createGame(l: Scene, tops: Float32Array | null, seed: number, every: number, grown: boolean): Game {
  const plant = growPlant(l, seed);
  const sway = createSway(plant);
  sway.grown = grown ? 9 : 0;
  const g: Game = {
    l, plant, sway, tops, every,
    eye: [l.ink.left + l.ink.width * 0.6, -(l.ink.top + l.ink.height * 0.3), 1700],
    blooms: plant.flowers.map((f) => ({ open: grown ? f.open : 0, aim: f.open, speed: 0, swell: 1, swellTo: 1, grown: new Float32Array(f.petals.length).fill(1), back: new Float32Array(f.petals.length) })),
    fliers: [], specks: [], hold: null, time: 0, goes: 0, busy: true, petalsNew: true, gold: null,
    nextIdle: grown ? 6 : GROW + 1.1, idles: 0, nextTear: 0, todo: [], rng: createRng(seed + 77),
  };
  return g;
}

/** How large flower `i` is now. */
export const flowerSize = (g: Game, i: number): number => {
  const f = g.plant.flowers[i];
  const born = g.sway.grown > 2 ? 1 : grownOf(g.sway, bornAt(g.plant, f.shoot, 1), 0.3);
  return f.size * g.blooms[i].swell * born;
};

/** The outermost petal that is there, or -1; with `toward`, the outer one that points most that way. */
function outermost(g: Game, i: number, toward?: Readonly<Vec3>): number {
  const f = g.plant.flowers[i];
  const b = g.blooms[i];
  if (toward) {
    let [most, found] = [-Infinity, -1];
    for (let k = Math.floor(f.petals.length * 0.5); k < f.petals.length - 5; k++) {
      const a = f.petals[k].azimuth;
      const d = dot(turn(g.sway.flowerQ[i], [Math.sin(a), 0, Math.cos(a)]), toward);
      if (b.grown[k] > 0.95 && d > most) [most, found] = [d, k];
    }
    return found;
  }
  let best = -1;
  for (let k = f.petals.length - 6; k >= 6; k--) {
    if (b.grown[k] < 0.95) continue;
    // Not always the very last one: any of the outer ring.
    if (best < 0) best = k;
    else if (best - k < 5 && g.rng() < 0.35) return k;
  }
  return best;
}

/** One petal lets go. Returns it, in its place, before it moves. */
export function loosen(g: Game, i: number, regrow = 5, toward?: Readonly<Vec3>): Flier | null {
  const k = outermost(g, i, toward);
  if (k < 0 || g.fliers.length >= MAX_FLIERS) return null;
  const f = g.plant.flowers[i];
  const b = g.blooms[i];
  if (b.open < 0.45) return null;
  const petal = f.petals[k];
  const s = flowerSize(g, i);
  const o = openOf(petal.order, b.open);
  const q = g.sway.flowerQ[i];
  b.grown[k] = 0;
  b.back[k] = g.time + regrow * (0.8 + 0.5 * g.rng());
  g.petalsNew = true;
  const at = plus(g.sway.flowerAt[i], turn(q, centre(petal, o, 0.55)), s);
  const out = turn(q, [Math.sin(petal.azimuth), 0.2, Math.cos(petal.azimuth)]);
  const flier: Flier = {
    petal, size: s, open: o, lean: meanLean(petal, o), loose: 0, at, q: times(q, around([0, 1, 0], petal.azimuth)),
    v: [out[0] * 26, out[1] * 26 - 8, Math.max(8, out[2] * 26)], w: [0.5 * (g.rng() - 0.5), 0.4 * (g.rng() - 0.5), 0.5 * (g.rng() - 0.5)],
    way: "air", age: 0, gold: false, show: 1, seed: g.rng(), turnAt: 0, out: false, drift: 0,
  };
  g.fliers.push(flier);
  return flier;
}

export function dust(g: Game, at: Readonly<Vec3>, n: number, speed: number, kind: 0 | 1): void {
  for (let i = 0; i < n && g.specks.length < 220; i++) {
    const a = g.rng() * Math.PI * 2;
    const s = speed * (0.25 + 0.75 * g.rng());
    const span = kind ? 0.7 + 0.5 * g.rng() : 1.2 + 1.9 * g.rng();
    g.specks.push({ at: [at[0] + 14 * (g.rng() - 0.5), at[1] + 14 * (g.rng() - 0.5), at[2] + 14 * g.rng()], v: [Math.cos(a) * s, Math.sin(a) * s + (kind ? 40 : 12), 30 * (g.rng() - 0.3)], size: (kind ? 1.1 + 1.1 * g.rng() : 0.55 + 0.8 * g.rng() ** 2) * Math.max(0.8, g.l.k), life: span, span, kind });
  }
}

/** A bud opens, wide and at once visible. */
export function unfold(g: Game, i: number, slow = 1): void {
  const b = g.blooms[i];
  const kind = g.plant.flowers[i].kind;
  b.aim = 1;
  b.speed = 1.05 / slow;
  b.swellTo = kind === "bud" ? 1.75 : kind === "half" ? 1.35 : 1;
  push(g.sway.necks[g.plant.flowers[i].shoot], [30, 40, 30], 1);
}
export const isShut = (g: Game, i: number): boolean => g.blooms[i].aim < 0.8;

export interface Near {
  on: "flower" | "stem";
  index: number;
  dist: number;
}
/** What of the plant is nearest to a point on the page: flowers count from their edge. */
export function nearest(g: Game, x: number, y: number): Near | null {
  let best: Near | null = null;
  g.plant.flowers.forEach((_, i) => {
    const up = turn(g.sway.flowerQ[i], [0, 0.45, 0]);
    const s = flowerSize(g, i);
    const [px, py] = onPage(plus(g.sway.flowerAt[i], up, s), g.eye);
    const dist = Math.max(0, Math.hypot(px - x, py - y) - s * 0.72);
    if (!best || dist < best.dist) best = { on: "flower", index: i, dist };
  });
  for (let i = 3; i < NODES; i++) {
    const p = g.sway.points[i];
    if (p[2] < -14) continue;
    const [px, py] = onPage(p, g.eye);
    const dist = Math.max(0, Math.hypot(px - x, py - y) - 8);
    if (!best || dist < best.dist - 4) best = { on: "stem", index: i, dist };
  }
  return best;
}

function bend(g: Game, i: number, f: Readonly<Vec3>): void {
  const { uv } = g.sway;
  for (let k = Math.max(1, i - 9); k < Math.min(NODES, i + 10); k++) {
    const w = Math.exp(-(((k - i) / 4) ** 2));
    for (let c = 0; c < 3; c++) uv[k * 3 + c] += f[c] * w;
  }
}
export const nodeOf = (g: Game, shoot: number): number => Math.round(g.plant.shoots[shoot].at * (NODES - 1));

/** The first go opens a bud, the second shakes the whole branch, the third turns it to gold. */
export function go(g: Game, x: number, y: number): void {
  if (g.gold) return;
  g.nextIdle = Math.max(g.nextIdle, g.time + 9);
  const n = g.goes % 3;
  g.goes++;
  if (n === 0) {
    let best = -1;
    let far = Infinity;
    g.plant.flowers.forEach((_, i) => {
      const [px, py] = onPage(g.sway.flowerAt[i], g.eye);
      const d = Math.hypot(px - x, py - y);
      if (isShut(g, i) && d < far) [best, far] = [i, d];
    });
    if (best >= 0) {
      unfold(g, best);
      dust(g, plus(g.sway.flowerAt[best], [0, 10, 20]), 9, 34, 0);
      return;
    }
  }
  if (n < 2) {
    const at = nearest(g, x, y);
    const i = at ? (at.on === "flower" ? nodeOf(g, g.plant.flowers[at.index].shoot) : at.index) : 20;
    shake(g, i);
    return;
  }
  gild(g, fromPage(x, y, 0, g.eye));
}

export function shake(g: Game, node: number): void {
  const jolt = 330 * g.l.k;
  bend(g, node, [-jolt * 0.6, jolt * 0.8, jolt * 0.35]);
  g.todo.push({ at: g.time + 0.16, run: () => bend(g, node, [jolt * 0.9, -jolt * 1.1, 0]) });
  g.plant.flowers.forEach((f, i) => {
    const [px] = onPage(g.sway.flowerAt[i], g.eye);
    const late = 0.05 + Math.abs(px - g.sway.points[node][0]) / 1500;
    push(g.sway.shoots[f.shoot], [g.rng() * 160 - 80, 190, 60], 1);
    const n = f.kind === "bloom" ? 7 : 3;
    for (let k = 0; k < n; k++) {
      g.todo.push({ at: g.time + late + 0.1 * k + 0.12 * g.rng(), run: () => {
        const p = loosen(g, i, 4);
        if (!p) return;
        const up = 90 + 150 * g.rng();
        p.v = plus(p.v, [150 * (g.rng() - 0.5), up, 40 * g.rng()]);
        p.w = plus(p.w, [5 * (g.rng() - 0.5), 4 * (g.rng() - 0.5), 5 * (g.rng() - 0.5)]);
      } });
    }
    g.todo.push({ at: g.time + late, run: () => {
      dust(g, plus(g.sway.flowerAt[i], [0, f.size * 0.4, 10]), 8, 190, 1);
      dust(g, plus(g.sway.flowerAt[i], [0, f.size * 0.4, 10]), 6, 60, 0);
    } });
  });
}

/** Gold runs over everything from one point, holds, and then flies. */
export function gild(g: Game, at: Vec3): void {
  let reach = 0;
  for (const p of [...g.sway.points, ...g.sway.flowerAt]) reach = Math.max(reach, size(sub(p, at)));
  g.gold = { at, t: 0, reach: reach + 130, let: g.blooms.map(() => false) };
  g.fliers.forEach((f) => {
    if (f.way === "rest") f.gold = true;
  });
}
/** How far the gold has spread, and how far it has gone again. */
export function goldReach(g: Game): { on: number; off: number; glow: number } {
  if (!g.gold) return { on: 0, off: 0, glow: 0 };
  const { t, reach } = g.gold;
  const run = (s: number) => reach * (1 - (1 - clamp(s, 0, 1)) ** 1.7);
  return { on: Math.max(1, run(t / 1.25)), off: t > HOLD_GOLD ? Math.max(1, run((t - HOLD_GOLD) / 1.5)) : 0, glow: 1 };
}

function stepGold(g: Game, dt: number): void {
  const gold = g.gold;
  if (!gold) return;
  gold.t += dt;
  const { off } = goldReach(g);
  g.plant.flowers.forEach((f, i) => {
    if (gold.let[i] || off < size(sub(g.sway.flowerAt[i], gold.at))) return;
    gold.let[i] = true;
    const n = f.kind === "bloom" ? 9 : 4;
    for (let k = 0; k < n; k++) {
      const p = loosen(g, i, 2.2);
      if (!p) break;
      Object.assign(p, { gold: true, way: "ring", turnAt: g.rng() });
      p.v = plus(p.v, [90 * (g.rng() - 0.3), 120 + 90 * g.rng(), 60 * (g.rng() - 0.2)]);
      p.w = [6 * (g.rng() - 0.5), 6 * (g.rng() - 0.5), 6 * (g.rng() - 0.5)];
    }
    dust(g, plus(g.sway.flowerAt[i], [0, f.size * 0.4, 12]), 16, 130, 0);
    push(g.sway.shoots[f.shoot], [40, 130, 20], 1);
  });
  if (gold.t > HOLD_GOLD + 1.6) g.gold = null;
}

/** The golden petals stream round the title, behind it to the left and in front to the right, and away: up between the title and his back, or out to the right where they dance above it. */
export function ring(f: Flier, l: Scene, dt: number): void {
  const { ink } = l;
  const [cx, cy] = [ink.left + ink.width / 2, -(ink.top + ink.height * 0.45)];
  // Each has its own way and its own haste, so that they string out and the title stays readable between them.
  const wide = 0.86 + 0.34 * ((f.seed * 7.3) % 1);
  const [rx, rz] = [ink.width * 0.55 * wide, 170 * wide * Math.max(0.6, l.k)];
  const a = Math.atan2(f.at[2] / rz, (f.at[0] - cx) / rx);
  const fast = 2.3 + 2.3 * f.seed;
  // Only from the front of the right end do they leave, one after the other.
  if (f.age > 0.5 + 0.7 * f.turnAt && f.at[2] > 0 && f.at[0] > cx + rx * 0.2) f.out = true;
  const lane = (f.turnAt - 0.5) * ink.height * 1.05 + Math.sin(a * 2 + f.seed * 6) * 8;
  const want: Vec3 = f.out
    ? l.back === null ? [620 * l.k + 60, -20 * l.k, 40] : [Math.min(140 * l.k, (l.back - 90 * l.k - f.at[0]) * 3), (380 + 160 * f.turnAt) * l.k, 20]
    : [Math.sin(a) * rx * fast + (cx + Math.cos(a) * rx - f.at[0]) * 2.5, (cy + lane - f.at[1]) * 3.2, -Math.cos(a) * rz * fast + (Math.sin(a) * rz - f.at[2]) * 2.5];
  const s = 1 - Math.exp(-(f.out ? 3.4 : 5.5) * dt);
  for (let c = 0; c < 3; c++) {
    f.v[c] += (want[c] - f.v[c]) * s;
    f.at[c] += f.v[c] * dt;
  }
  f.q = times(byVector(f.w, dt), f.q);
  if (f.out) f.show -= dt / 0.95;
}

function stepFliers(g: Game, dt: number): void {
  const { l } = g;
  const floor = -l.floor;
  for (const f of g.fliers) {
    f.age += dt;
    f.loose = Math.min(1, f.loose + dt / 0.45);
    if (f.way === "ring") ring(f, g.l, dt);
    else if (f.way === "rest") {
      if (f.age > 16 || (f.gold && f.age > 1)) f.show -= dt / 1.2;
    } else if (f.way === "hand" && g.hold) {
      const h = g.hold;
      const to = fromPage(h.x, h.y, 46, g.eye);
      const was: Vec3 = [...f.at];
      const s = 1 - Math.exp(-26 * dt);
      for (let c = 0; c < 3; c++) f.at[c] += (to[c] - f.at[c]) * s;
      for (let c = 0; c < 3; c++) f.v[c] = lerp(f.v[c], (f.at[c] - was[c]) / Math.max(dt, 1e-3), 0.35);
      // Held at its foot, it streams behind the hand.
      const lean = byVector([-f.v[1] * 0.0016, f.v[0] * 0.0005, -f.v[0] * 0.0016]);
      f.q = partWay(f.q, times(lean, between(hollow(f), [-0.33, 0.3, 0.895])), 1 - Math.exp(-9 * dt));
      f.w = [f.v[1] * -0.004, 0, f.v[0] * -0.004];
    } else {
      const [px, py] = onPage(f.at, g.eye);
      // Under the title the air draws to the right, off the text.
      const under = py > l.ink.top + l.ink.height && !l.phone ? smoothstep(l.ink.left + l.ink.width + 170 * l.k, l.ink.left, px) : 0;
      const wind: Vec3 = [16 + f.drift + 330 * under + 22 * Math.sin(g.time * 0.9 + f.seed * 6), 36 * under, 0];
      const above = f.at[1];
      f.drift *= Math.exp(-0.75 * dt);
      fly(f, wind, dt);
      // It may come to lie on the letters.
      const half = f.size * f.petal.width * 0.5;
      const top = ledgeLevel(g.tops, l.ink, px - half, px + half, 0.3);
      const rest = f.size * 0.13;
      if (top !== null && f.v[1] < 0 && above >= -top + rest && f.at[1] < -top + rest) lie(f, -top + rest, 4);
      else if (f.at[1] < floor && f.v[1] < 0) lie(f, floor, 18 + 30 * f.seed);
      if (py > l.height + 60 || px < -80 || px > l.width + 80) f.show = 0;
    }
  }
  const n = g.fliers.length;
  g.fliers = g.fliers.filter((f) => f.show > 0);
  if (g.fliers.length !== n) g.petalsNew = true;
}
function lie(f: Flier, y: number, z: number): void {
  Object.assign(f, { way: "rest", age: 0, v: [0, 0, 0], w: [0, 0, 0] });
  f.at = [f.at[0], y, z];
  // Like a small boat, its hollow up and a little towards us.
  const up: Vec3 = [0.12, 0.86, 0.49];
  f.q = times(around(up, f.seed * 6.28), between(hollow(f), up));
}

function stepHold(g: Game, dt: number): void {
  const h = g.hold;
  if (!h || h.on === "petal") return;
  if (h.on === "stem") {
    const to = plus(fromPage(h.x, h.y, g.sway.points[h.index][2], g.eye), h.off, -1);
    const d = sub(to, g.sway.points[h.index]);
    const s = Math.min(1, 90 / (size(d) || 1)) * 62 * dt;
    bend(g, h.index, [d[0] * s, d[1] * s, 0]);
    const o = h.index * 3;
    for (let c = 0; c < 3; c++) g.sway.uv[o + c] *= 1 - Math.min(1, 9 * dt);
    return;
  }
  const f = g.plant.flowers[h.index];
  const at = g.sway.flowerAt[h.index];
  const to = plus(fromPage(h.x, h.y, at[2], g.eye), h.off, -1);
  const d = sub(to, at);
  const reach = size(d);
  const hinge = g.sway.shoots[f.shoot];
  const s = Math.min(1, 130 / (reach || 1));
  push(hinge, [d[0] * s, d[1] * s, 0], 300 * dt);
  for (let c = 0; c < 3; c++) hinge.v[c] *= 1 - Math.min(1, 14 * dt);
  bend(g, nodeOf(g, f.shoot), [d[0] * s * 46 * dt, d[1] * s * 46 * dt, 0]);
  // Pulled further than it will go, one petal comes away and stays in the hand.
  if (reach > 52 * Math.max(0.7, g.l.k) && f.kind !== "bud" && g.blooms[h.index].open > 0.45) {
    const p = loosen(g, h.index, 5);
    if (!p) return;
    p.way = "hand";
    h.on = "petal";
    h.flier = p;
    push(hinge, [-d[0] * 5, -d[1] * 5, 40], 1);
    dust(g, p.at, 5, 60, 0);
  }
}

/** The pointer goes past: it is wind, and a fast stroke across a rose costs it petals. */
export function brush(g: Game, x: number, y: number, vx: number, vy: number): boolean {
  if (g.hold) {
    Object.assign(g.hold, { x, y, vx, vy });
    return true;
  }
  const speed = Math.hypot(vx, vy);
  if (speed < 40 || g.sway.grown < 1.2) return g.busy;
  let hit = false;
  const cap = Math.min(1, 1500 / speed);
  g.plant.flowers.forEach((f, i) => {
    const [px, py] = onPage(plus(g.sway.flowerAt[i], turn(g.sway.flowerQ[i], [0, 0.4, 0]), f.size), g.eye);
    const s = flowerSize(g, i);
    const near = 1 - smoothstep(s * 0.7, s * 1.25 + 26, Math.hypot(px - x, py - y));
    if (near <= 0) return;
    hit = true;
    push(g.sway.shoots[f.shoot], [vx * cap * near * 0.13, -vy * cap * near * 0.13, 0], 1);
    if (speed > 1150 && near > 0.55 && g.time > g.nextTear) {
      g.nextTear = g.time + 0.09;
      const p = loosen(g, i, 4.5);
      if (p) {
        p.v = [vx * cap * 0.24, -vy * cap * 0.24 + 40, 40];
        p.w = [6 * (g.rng() - 0.5), 5 * (g.rng() - 0.5), -vx * 0.003];
        dust(g, p.at, 3, 90, 0);
      }
    }
  });
  g.plant.sprays.forEach((_, i) => {
    const [px, py] = onPage(g.sway.sprayTips[i], g.eye);
    const near = 1 - smoothstep(12, 62, Math.hypot(px - x, py - y));
    if (near <= 0) return;
    hit = true;
    push(g.sway.sprays[i], [vx * cap * near * 0.2, -vy * cap * near * 0.2, 0], 1);
  });
  return hit || g.busy;
}

export function take(g: Game, x: number, y: number): boolean {
  if (g.sway.grown < 1.2) return false;
  // A petal in the air can be caught.
  for (const f of g.fliers) {
    const [px, py] = onPage(f.at, g.eye);
    if (f.way === "ring" || Math.hypot(px - x, py - y) > f.size * 0.45 + 8) continue;
    Object.assign(f, { way: "hand", age: 0, show: 1 });
    g.hold = { on: "petal", index: 0, off: [0, 0, 0], x, y, vx: 0, vy: 0, flier: f };
    return true;
  }
  const at = nearest(g, x, y);
  if (!at || at.dist > (g.l.phone ? 26 : 20)) return false;
  const p = at.on === "flower" ? g.sway.flowerAt[at.index] : g.sway.points[at.index];
  g.hold = { on: at.on, index: at.index, off: sub(fromPage(x, y, p[2], g.eye), p), x, y, vx: 0, vy: 0, flier: null };
  return true;
}
export function letGo(g: Game, vx: number, vy: number): void {
  const h = g.hold;
  g.hold = null;
  if (!h) return;
  g.nextIdle = Math.max(g.nextIdle, g.time + 7);
  const cap = Math.min(1, 1300 / (Math.hypot(vx, vy) || 1));
  if (h.flier && h.flier.way === "hand") {
    h.flier.way = "air";
    h.flier.age = 0;
    h.flier.v = [vx * cap * 0.8, -vy * cap * 0.8, 10];
  }
}

/** A small thing by itself: a petal lets go, or a breath of air goes through the leaves. */
export function idle(g: Game): void {
  const first = g.idles++ === 0;
  if (first) {
    // The opening shows what it is: a bud opens, and the big rose loses a petal over the title.
    const bud = g.plant.flowers.findIndex((f) => f.kind === "half");
    unfold(g, bud >= 0 ? bud : g.plant.flowers.findIndex((f) => f.kind === "bud"), 1.6);
  }
  const over = g.plant.flowers.map((f, i) => ({ f, i })).filter(({ f }) => f.kind === "bloom");
  const pick = over[Math.floor(g.rng() * over.length)] ?? { i: 0 };
  const late = first ? 1.5 : 0.35;
  breath(g);
  g.todo.push({ at: g.time + late, run: () => {
    const p = loosen(g, first ? (g.l.phone ? 0 : 1) : pick.i, 6, [-0.75, 0.6, 0.3]);
    // A breath lifts it out: it sails to the left, over the title, before it lies down.
    if (!p) return;
    p.v = plus(p.v, [-130 * g.l.k, 270 * g.l.k, 50]);
    p.drift = -120 * g.l.k;
  } });
  g.nextIdle = g.time + g.every * (0.8 + 0.5 * g.rng());
}
/** Air from the window side, through the branch from right to left. */
export function breath(g: Game, k = 1): void {
  g.plant.shoots.forEach((s, i) => {
    const x = g.sway.tips[i][0];
    const late = Math.max(0, (g.l.ink.left + g.l.ink.width + 100 - x) / 900);
    g.todo.push({ at: g.time + late, run: () => push(g.sway.shoots[i], [-24 * k, 5, -8 * k], 1) });
    void s;
  });
  g.plant.sprays.forEach((_, i) => {
    const late = Math.max(0, (g.l.ink.left + g.l.ink.width + 100 - g.sway.sprayTips[i][0]) / 900);
    g.todo.push({ at: g.time + late, run: () => push(g.sway.sprays[i], [-30 * k, 14 * (g.rng() - 0.3), 16 * (g.rng() - 0.5)], 1) });
  });
}

export function step(g: Game, dt: number): void {
  g.time += dt;
  if (g.sway.grown < 1.4) {
    g.sway.grown = Math.min(1.4, g.sway.grown + (1.4 / GROW) * dt);
    if (g.sway.grown >= 1.4) g.sway.grown = 9;
  }
  if (g.todo.length) {
    const due = g.todo.filter((t) => t.at <= g.time);
    if (due.length) {
      g.todo = g.todo.filter((t) => t.at > g.time);
      due.forEach((t) => t.run());
    }
  }
  if (g.time > g.nextIdle && !g.hold && !g.gold) idle(g);
  let live = 0;
  stepHold(g, dt);
  live = Math.max(live, stepSway(g.sway, dt));
  g.blooms.forEach((b, i) => {
    const f = g.plant.flowers[i];
    if (g.sway.grown < 2 && grownOf(g.sway, bornAt(g.plant, f.shoot, 1), 0.3) < 0.25) return;
    const d = b.aim - b.open;
    const step1 = clamp(d, -dt * 0.5, dt * Math.max(0.7, b.speed) * (0.25 + 1.4 * Math.min(1, Math.abs(d) * 2)));
    b.open += step1;
    b.swell += (b.swellTo - b.swell) * (1 - Math.exp(-2.6 * dt));
    if (Math.abs(d) > 0.004 || Math.abs(b.swell - b.swellTo) > 0.004) live = 1;
    for (let k = 0; k < b.grown.length; k++) {
      if (b.grown[k] >= 1 || g.time < b.back[k]) continue;
      b.grown[k] = Math.min(1, b.grown[k] + dt / 1.8);
      g.petalsNew = true;
      live = 1;
    }
  });
  stepGold(g, dt);
  stepFliers(g, dt);
  for (const s of g.specks) {
    s.life -= dt;
    const drag = Math.exp(-(s.kind ? 0.6 : 1.9) * dt);
    for (let c = 0; c < 3; c++) {
      s.v[c] *= drag;
      s.at[c] += s.v[c] * dt;
    }
    s.v[1] -= (s.kind ? 720 : -5) * dt;
    if (!s.kind) s.v[0] += (14 + 12 * Math.sin(g.time * 1.3 + s.size * 9)) * dt;
  }
  g.specks = g.specks.filter((s) => s.life > 0);
  const moving = g.fliers.some((f) => f.way !== "rest" || f.show < 1);
  g.busy = live > 0.05 || moving || g.specks.length > 0 || g.hold !== null || g.gold !== null || g.todo.length > 0 || g.sway.grown < 2;
}
/** Seconds until something happens by itself. */
export function quietFor(g: Game): number {
  let next = g.nextIdle;
  for (const f of g.fliers) if (f.way === "rest") next = Math.min(next, g.time + Math.max(0.05, 16.05 - f.age));
  for (const b of g.blooms) for (let k = 0; k < b.grown.length; k++) if (b.grown[k] < 1) next = Math.min(next, b.back[k]);
  return Math.max(0.05, next - g.time);
}
/** It slept for `s` seconds. */
export function skip(g: Game, s: number): void {
  g.time += s;
  for (const f of g.fliers) f.age += s;
}
export const midStem = (g: Game, t: number): Vec3 => pointOn(g.sway.points, t);
export type { Quat };
