/**
 * The third go: a whirl of wind gathers every leaf into one tall slow column of gold beside the title. It holds for a
 * breath with the low sun inside it, bows, and lets everything rain over the letters, until the title wears them like a
 * hat. One last leaf comes late. Pure.
 */
import { between, clamp, smoothstep } from "../kit";
import { solid } from "./air";
import { State, type Leaf } from "./flight";
import type { Play } from "./pile";
import { spin } from "./turn";

export interface Whirl {
  t: number;
  /** The angle of the whole column. */
  turn: number;
  /** Leaves may lie on the letters now. */
  hat: boolean;
  let: boolean;
  late: number;
}

const GATHER = 2.1;
const HOLD = 1.5;
const BOW = 0.95;
const END = GATHER + HOLD + BOW;

export function createWhirl(p: Play): Whirl {
  const { l, rng } = p;
  const { column } = l;
  p.leaves.forEach((leaf) => {
    if (leaf.slot >= 0) p.who[leaf.slot] = -1;
    leaf.x += leaf.ox;
    leaf.y += leaf.oy;
    Object.assign(leaf, { slot: -1, held: false, stir: 0, ox: 0, oy: 0, ovx: 0, ovy: 0, state: State.Whirl, h: rng() ** 0.85, r: between(rng, 0.72, 1) });
    // Two ribbons that wind up round nothing but light: the gaps between them show that it turns.
    leaf.a = leaf.h * Math.PI * 2 * 1.9 + (rng() < 0.5 ? Math.PI : 0) + between(rng, -1, 1) * between(rng, 0, 0.95);
    // From the outside in: the near ones are lifted first.
    leaf.age = -clamp(Math.abs(leaf.x - column.x) / (900 * l.s), 0, 0.9) - rng() * 0.25;
    leaf.vx = leaf.vy = leaf.vz = 0;
    // Under the text there is no way up: the wind takes them out on the right and brings them in again on the left.
    leaf.out = l.roof && leaf.y > l.roof ? 1 : 0;
    if (leaf.out) leaf.age = -clamp((l.width - leaf.x) / (1500 * l.s), 0, 0.5) - rng() * 0.2;
    leaf.wx = between(rng, -3, 3);
    leaf.wz = between(rng, -3, 3);
  });
  p.hand.down = false;
  p.hand.held = 0;
  return { t: 0, turn: 0, hat: false, let: false, late: Math.floor(rng() * p.leaves.length) };
}

/** Where a leaf of the column is at height share `h` and angle `a`. */
function inColumn(p: Play, w: Whirl, leaf: Leaf): { x: number; y: number; d: number; r: number } {
  const { column, s } = p.l;
  const h = clamp(leaf.h + 0.02 * Math.sin(w.t * 1.3 + leaf.phase), 0, 1);
  // Narrow at the foot, full above the middle, and it sways.
  const wide = column.r * (0.34 + 0.66 * smoothstep(0, 0.75, h)) * (1 - 0.18 * smoothstep(0.8, 1, h));
  const bow = smoothstep(0, 1, (w.t - GATHER - HOLD) / BOW);
  const a = leaf.a + w.turn;
  const tall = column.foot - column.top;
  const sway = Math.sin(w.t * 1.7 - h * 2.6) * 10 * s * h;
  const x = column.x + sway - bow * h * h * (column.x - (p.l.ink.left + 0.62 * p.l.ink.width)) + Math.cos(a) * wide * leaf.r;
  const y = column.foot - h * tall * (1 - 0.26 * bow * h) + Math.sin(a) * wide * leaf.r * 0.2;
  return { x, y, d: 0.55 + 0.42 * Math.sin(a) * leaf.r, r: wide };
}

/** One step; false when it is over. */
export function stepWhirl(p: Play, w: Whirl, dt: number): boolean {
  w.t += dt;
  const hold = smoothstep(GATHER - 0.7, GATHER + 0.3, w.t);
  w.turn += (4.6 - 2.9 * hold) * dt;
  // The light may only grow slowly, whatever happens: from nothing to all of it in 1.6 seconds.
  const want = w.let ? 0 : smoothstep(0.7, GATHER + 0.5, w.t);
  p.glow = clamp(want, p.glow - dt / 0.9, p.glow + dt / 1.6);
  if (w.t < END) {
    for (const leaf of p.leaves) {
      if (leaf.state !== State.Whirl) continue;
      leaf.age += dt;
      if (leaf.age < 0) continue;
      if (leaf.out) {
        leaf.vx += 1500 * p.l.s * dt;
        leaf.x += leaf.vx * dt;
        leaf.y += Math.sin(w.t * 9 + leaf.phase) * 60 * p.l.s * dt;
        solid(p, leaf, dt);
        spin(leaf.q, leaf.wx, leaf.wx * 0.5, leaf.wz * 2, dt);
        if (leaf.x > p.l.width + 60 * p.l.s) Object.assign(leaf, { out: 0, age: 0, x: -60 * p.l.s, y: p.l.column.foot - leaf.h * (p.l.column.foot - p.l.column.top) });
        continue;
      }
      const to = inColumn(p, w, leaf);
      const k = 1 - Math.exp(-(0.8 + 9 * smoothstep(0, 1.3, leaf.age)) * dt);
      const [ox, oy] = [leaf.x, leaf.y];
      leaf.x += (to.x - leaf.x) * k;
      leaf.y += (to.y - leaf.y) * k;
      leaf.d += (to.d - leaf.d) * k;
      solid(p, leaf, dt);
      leaf.vx = (leaf.x - ox) / dt;
      leaf.vy = (leaf.y - oy) / dt;
      leaf.shade += (1 - leaf.shade) * Math.min(1, 5 * dt);
      // They turn with the column and round themselves.
      spin(leaf.q, leaf.wx * 0.5, -(4.6 - 2.9 * hold), leaf.wz * 0.5, dt);
    }
    return true;
  }
  if (!w.let) {
    w.let = true;
    w.hat = true;
    p.hatUntil = p.time + 16;
    const { l, rng } = p;
    p.leaves.forEach((leaf, i) => {
      if (leaf.state !== State.Whirl) return;
      leaf.state = State.Fly;
      leaf.age = 0;
      leaf.load = between(rng, 0.05, 0.3);
      const last = i === w.late;
      leaf.vx = last ? -20 : leaf.vx * 0.5 - (60 + 330 * leaf.h) * between(rng, 0.3, 1.2) * l.s;
      leaf.vy = last ? -90 : -between(rng, 40, 260) * l.s;
      leaf.vz = between(rng, -60, 60);
      if (l.roof && !last && i % 4) {
        // Most of them go round once more, to where they lay.
        leaf.vx = -between(rng, 420, 800) * l.s;
        leaf.out = -1;
      }
      if (last) Object.assign(leaf, { x: l.ink.left + 0.6 * l.ink.width, y: -60 * l.s, age: -3.4 });
    });
  }
  return p.glow > 0 || p.leaves.some((q) => q.state === State.Fly);
}
