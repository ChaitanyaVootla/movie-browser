/** What the forest floor gives: leaves that lie about and jump, dust, splinters. */
import { clamp, smoothstep, type Rng } from "../kit";
import { basis } from "./bodies";
import type { Boards } from "./boards";
import { project, type Camera, type V3 } from "./layout";
import { CHIP, LEAVES, PUFFS } from "./sprites";

/** A leaf with a place of its own: it always comes back to it. */
export interface Lying {
  at: V3;
  size: number;
  kind: number;
  turn: V3;
  cap: number;
  /** Hop: time, length, height, sideways. */
  t: number;
  T: number;
  high: number;
  side: number;
  whirl: number;
}
interface Loose {
  kind: number;
  p: [number, number, number];
  v: [number, number, number];
  turn: [number, number, number];
  spin: V3;
  size: number;
  age: number;
  life: number;
  beat: number;
  /** Fades out below this. */
  floor: number;
}
interface Puff {
  p: [number, number, number];
  v: [number, number, number];
  size: number;
  grow: number;
  age: number;
  life: number;
  thick: number;
  spin: number;
  cell: number;
}
interface Chip {
  p: [number, number, number];
  v: [number, number, number];
  turn: number;
  spin: number;
  size: number;
  age: number;
}
export interface Debris {
  lying: Lying[];
  loose: Loose[];
  puffs: Puff[];
  chips: Chip[];
}
export const noDebris = (): Debris => ({ lying: [], loose: [], puffs: [], chips: [] });
export const debrisAtRest = (d: Debris): boolean => !d.loose.length && !d.puffs.length && !d.chips.length && d.lying.every((l) => l.T === 0);

export function layLeaves(spots: readonly { at: V3; size: number; kind: number; turn: V3; cap: number }[]): Lying[] {
  return spots.map((s) => ({ ...s, t: 0, T: 0, high: 0, side: 0, whirl: 0 }));
}

/** Lying leaves near (x, y) jump. */
export function stir(d: Debris, x: number, y: number, power: number, reach: number, rng: Rng): void {
  for (const l of d.lying) {
    const near = Math.exp(-Math.hypot(l.at[0] - x, l.at[1] - y) / reach) * power;
    if (near < 0.08) continue;
    if (l.T > 0 && l.t / l.T < 0.5) continue;
    Object.assign(l, { t: 0, T: 0.42 + 0.75 * Math.min(1.2, near), high: Math.min(l.cap, 95 * near + 6), side: (rng() - 0.5) * 60 * near, whirl: (rng() < 0.5 ? -1 : 1) * (near > 0.55 ? 1 : 0) });
  }
}

export function dust(d: Debris, x: number, y: number, wide: number, power: number, rng: Rng, z = 0): void {
  const n = Math.round(4 + 7 * power);
  for (let i = 0; i < n && d.puffs.length < 90; i++) {
    const side = (i + 0.5) / n - 0.5;
    d.puffs.push({
      p: [x + side * wide, y + (rng() - 0.6) * wide * 0.09, z + (rng() - 0.3) * 20], v: [side * (190 + 260 * power) + (rng() - 0.5) * 60, -(16 + 90 * rng() * power), 40 * rng()],
      size: 9 + 16 * rng() * (0.5 + power), grow: 60 + 90 * power * rng(), age: -rng() * 0.03, life: 0.45 + 0.6 * rng(), thick: (0.13 + 0.15 * rng()) * (0.6 + 0.4 * power), spin: rng() * 6, cell: Math.floor(rng() * PUFFS.length),
    });
  }
}
export function splinters(d: Debris, x: number, y: number, z: number, n: number, rng: Rng): void {
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * (0.08 + 0.84 * rng());
    const v = 260 + 520 * rng();
    d.chips.push({ p: [x + (rng() - 0.5) * 30, y, z], v: [Math.cos(a) * v, Math.sin(a) * v, (rng() - 0.3) * 300], turn: rng() * 6, spin: (rng() - 0.5) * 40, size: 3 + 5 * rng(), age: 0 });
  }
}

/** A leaf comes loose up in the crowns and comes down over the title. */
export function dropLeaf(d: Debris, x: number, y: number, floor: number, size: number, rng: Rng): void {
  d.loose.push({ kind: Math.floor(rng() * LEAVES.length), p: [x, y, 30 + rng() * 90], v: [(rng() - 0.5) * 50, 40 + 60 * rng(), 0], turn: [rng() * 6, rng() * 6, rng() * 6], spin: [1.5 + rng() * 2, 1 + rng() * 2, (rng() - 0.5) * 2], size: size * (0.75 + 0.5 * rng()), age: 0, life: 7, beat: 3 + rng() * 2, floor });
}

/** The wind of a swing takes what is in the air with it, off to the right. */
export function blow(d: Debris, power: number, rng: Rng): void {
  for (const o of d.loose) {
    o.v[0] = (1500 + 700 * rng()) * power;
    o.v[1] = -(120 + 260 * rng()) * power;
    o.life = Math.min(o.life, o.age + 0.8);
  }
}

export function stepDebris(d: Debris, dt: number): void {
  for (const l of d.lying) {
    if (!l.T) continue;
    l.t += dt;
    if (l.t >= l.T) l.t = l.T = 0;
  }
  for (const o of d.loose) {
    o.age += dt;
    if (o.age < 0) continue;
    const s = Math.sin(o.age * o.beat);
    o.v[0] += (s * 95 - o.v[0]) * Math.min(1, dt * 3);
    o.v[1] += (78 + 46 * Math.abs(s) - o.v[1]) * Math.min(1, dt * 3);
    for (let k = 0; k < 3; k++) {
      o.p[k] += o.v[k] * dt;
      o.turn[k] += o.spin[k] * dt * (0.6 + 0.5 * s);
    }
  }
  d.loose = d.loose.filter((o) => o.age < o.life && o.p[1] < o.floor + 60);
  const drag = Math.exp(-dt * 4.2);
  for (const p of d.puffs) {
    p.age += dt;
    if (p.age < 0) continue;
    for (let k = 0; k < 3; k++) {
      p.p[k] += p.v[k] * dt;
      p.v[k] *= drag;
    }
    p.size += p.grow * dt * drag;
    p.v[1] -= 14 * dt;
  }
  d.puffs = d.puffs.filter((p) => p.age < p.life);
  for (const c of d.chips) {
    c.age += dt;
    c.v[1] += 1900 * dt;
    for (let k = 0; k < 3; k++) c.p[k] += c.v[k] * dt;
    c.turn += c.spin * dt;
  }
  d.chips = d.chips.filter((c) => c.age < 0.75);
}

const LIGHT: V3 = [0.25, -0.78, 0.57];
/** Two halves along the middle rib, folded a little; `n` of them, each a `step` further back, make a streak. */
export function leaf(boards: Boards, at: V3, turn: V3, size: number, kind: number, fold: number, shade: number, alpha: number, far: number, n = 1, step: V3 = [0, 0, 0]): void {
  const [r, d, o] = basis(turn);
  const [u, v, w, h] = LEAVES[kind];
  const [cf, sf] = [Math.cos(fold), Math.sin(fold)];
  for (const side of [-1, 1]) {
    const e: V3 = [r[0] * cf * side + o[0] * sf, r[1] * cf * side + o[1] * sf, r[2] * cf * side + o[2] * sf];
    const up: V3 = [o[0] * cf - r[0] * sf * side, o[1] * cf - r[1] * sf * side, o[2] * cf - r[2] * sf * side];
    const lit = up[0] * LIGHT[0] + up[1] * LIGHT[1] + up[2] * LIGHT[2];
    // Light also comes through it: yellow-green.
    const b = shade * (0.34 + 0.86 * Math.abs(lit));
    const g = lit < 0 ? 1.12 : 1;
    const top = (x: number, y: number): V3 => [at[0] + e[0] * x * size + d[0] * y * size, at[1] + e[1] * x * size + d[1] * y * size, at[2] + e[2] * x * size + d[2] * y * size];
    const cell = side < 0 ? ([u + w / 2, v, -w / 2, h] as const) : ([u + w / 2, v, w / 2, h] as const);
    const [p, q, s, t] = [top(0, -1), top(1, -1), top(1, 1), top(0, 1)];
    const tint = [b, b * g, b * 0.92, alpha] as const;
    boards.quad(p, q, s, t, cell, tint, far);
    for (let i = 1; i < n; i++) {
      const back = (v: V3): V3 => [v[0] - step[0] * i, v[1] - step[1] * i, v[2] - step[2] * i];
      boards.quad(back(p), back(q), back(s), back(t), cell, tint, far);
    }
  }
}

export const drawLeaf = (boards: Boards, at: V3, turn: V3, size: number, kind: number, dusk: (x: number) => number): void => leaf(boards, at, turn, size, kind, 0.42, dusk(at[0]), 1, 0);

/** `dusk(x)`: how light it is there. */
export function drawDebris(d: Debris, boards: Boards, c: Camera, dusk: (x: number) => number): void {
  boards.use("sprites");
  for (const l of d.lying) {
    const u = l.T ? l.t / l.T : 0;
    const up = 4 * u * (1 - u);
    const swing = Math.sin(u * Math.PI * 3) * (1 - u) * (l.T ? 1 : 0);
    const at: V3 = [l.at[0] + l.side * up + swing * 7, l.at[1] - l.high * up, l.at[2] + 30 * up];
    leaf(boards, at, [l.turn[0] + l.whirl * Math.PI * 2 * (u * u * (3 - 2 * u)) + swing * 0.8, l.turn[1] + swing * 0.9, l.turn[2] + swing * 0.7], l.size, l.kind, 0.42 + 0.25 * up, dusk(l.at[0]), 1, 0);
  }
  for (const p of d.puffs) {
    if (p.age < 0) continue;
    const u = p.age / p.life;
    const s = project(c, p.p);
    const lit = clamp(dusk(s[0]), 0.3, 1) * 0.95;
    const [x, y] = [Math.cos(p.spin + u * 0.8) * p.size, Math.sin(p.spin + u * 0.8) * p.size];
    boards.flat(p.p, [x, y, 0], [-y, x, 0], PUFFS[p.cell], [lit, lit * 0.97, lit * 0.9, p.thick * smoothstep(0, 0.1, u) * (1 - u) ** 1.4], 0);
  }
  for (const k of d.chips) {
    const [x, y] = [Math.cos(k.turn) * k.size, Math.sin(k.turn) * k.size];
    boards.flat(k.p, [x, y, 0], [-y * 0.8, x * 0.8, 0], CHIP, [0.95, 0.9, 0.8, smoothstep(0.75, 0.5, k.age)], 0);
  }
  for (const o of d.loose) {
    const s = project(c, o.p);
    leaf(boards, o.p, o.turn, o.size, o.kind, 0.35, dusk(s[0]), smoothstep(0, 0.2, o.age) * smoothstep(o.life, o.life - 0.3, o.age) * smoothstep(o.floor, o.floor - 34, o.p[1]), 0);
  }
}
