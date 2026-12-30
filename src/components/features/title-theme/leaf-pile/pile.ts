/** The pile: which leaf lies where, who lies on whom, and how a leaf leaves its place. Pure: no page, no drawing. */
import { between, clamp, createRng } from "../kit";
import { State, type Leaf } from "./flight";
import type { Scene } from "./layout";
import type { LeafPileParams } from "./params";
import { DRESSES } from "./paint";
import { slotsOf, type Slot } from "./slots";
import type { Whirl } from "./whirl";

/** A gust that runs through the pile. */
interface Wave {
  x: number;
  dir: 1 | -1;
  speed: number;
  power: number;
  /** Where it dies. */
  to: number;
}

export interface Play {
  l: Scene;
  params: LeafPileParams;
  rng: () => number;
  slots: Slot[];
  /** Which leaf lies in each place; -1: nobody. */
  who: Int16Array;
  leaves: Leaf[];
  /** Leaves in drawing order. */
  order: number[];
  time: number;
  /** The visitor's hand and the wind it makes. */
  hand: { x: number; y: number; vx: number; vy: number; down: boolean; blow: number; held: number };
  waves: Wave[];
  /** Kicks that are still to come. */
  kicks: { x: number; y: number; at: number; power: number; lean: number }[];
  whirl: Whirl | null;
  /** 0..1 light from inside the column; it may only grow slowly. */
  glow: number;
  goes: number;
  lastGo: number;
  touched: number;
  /** When the next small thing happens by itself, and the next gust. */
  nextIdle: number;
  nextGust: number;
  /** While leaves lie on the letters: until when. */
  hatUntil: number;
  /** Some leaf moves. */
  busy: boolean;
}

export const MOST = 460;

function newLeaf(rng: () => number, i: number): Leaf {
  const tumbler = rng() < 0.4;
  return {
    x: 0, y: 0, d: 0, vx: 0, vy: 0, vz: 0, q: [0, 0, 0, 1], wx: 0, wy: 0, wz: 0, state: State.Rest, age: 0, slot: -1, load: 0,
    stir: 0, ox: 0, oy: 0, ovx: 0, ovy: 0, held: false, hx: 0, hy: 0, shade: 1,
    tile: i % DRESSES.length, size: between(rng, 0.84, 1.16), cup: between(rng, -0.16, 0.5), bend: between(rng, -0.22, 0.34), warm: rng(),
    phase: rng() * Math.PI * 2, light: between(rng, 0.8, 1.9), twirl: between(rng, 2, 11) * (rng() < 0.5 ? -1 : 1), tumble: tumbler ? between(rng, 14, 30) * (rng() < 0.5 ? -1 : 1) : between(rng, -5, 5),
    a: 0, h: 0, r: 0, out: 0, tries: 0, want: 1,
  };
}

export function createPlay(l: Scene, tops: Float32Array | null, seed: number, params: LeafPileParams): Play {
  const rng = createRng(seed + 5);
  const slots = slotsOf(l, tops, seed).slice(0, MOST + 90);
  const p: Play = {
    l, params, rng, slots, who: new Int16Array(slots.length).fill(-1), leaves: [], order: [], time: 0,
    hand: { x: -999, y: -999, vx: 0, vy: 0, down: false, blow: 0, held: 0 }, waves: [], kicks: [], whirl: null, glow: 0, goes: 0, lastGo: -9, touched: -9,
    nextIdle: 7, nextGust: 1.5, hatUntil: -1, busy: false,
  };
  // Shuffled dress, so that no two neighbours look alike.
  const deck = Array.from({ length: slots.length }, (_, i) => i).sort(() => rng() - 0.5);
  slots.forEach((slot, i) => {
    // Three places stay open: for the leaf that lets go of its letter.
    if (slot.kind === "hat" || p.leaves.length >= MOST || (slot.kind === "heap" && !slot.over.length && rng() < 0.02)) return;
    const leaf = newLeaf(rng, deck[i]);
    p.leaves.push(leaf);
    put(p, p.leaves.length - 1, i);
  });
  p.order = p.leaves.map((_, i) => i);
  for (const leaf of p.leaves) leaf.shade = leaf.want = shadeOf(p, leaf.slot);
  return p;
}

/** Lays a leaf into its place at once. */
export function put(p: Play, i: number, slot: number): void {
  const [leaf, at] = [p.leaves[i], p.slots[slot]];
  p.who[slot] = i;
  Object.assign(leaf, { slot, x: at.x, y: at.y, d: at.d, state: State.Rest, age: 0, vx: 0, vy: 0, vz: 0 });
  leaf.q = [...at.q];
}

/** How many leaves lie on this place. */
export function covered(p: Play, slot: number): number {
  let n = 0;
  for (const o of p.slots[slot].over) if (p.who[o] >= 0 && p.leaves[p.who[o]].state !== State.Fly) n++;
  return n;
}
export const shadeOf = (p: Play, slot: number): number => (slot < 0 ? 1 : Math.max(0.3, 1 - 0.23 * covered(p, slot)));

/** Lifts a leaf out of its place into the air. */
export function launch(p: Play, leaf: Leaf, vx: number, vy: number, vz: number, load: number, wait = 0): void {
  if (leaf.slot >= 0) p.who[leaf.slot] = -1;
  const { rng } = p;
  leaf.slot = -1;
  leaf.out = leaf.tries = 0;
  leaf.state = State.Fly;
  leaf.age = -wait;
  leaf.x += leaf.ox;
  leaf.y += leaf.oy;
  leaf.ox = leaf.oy = leaf.ovx = leaf.ovy = leaf.stir = 0;
  leaf.vx = vx;
  leaf.vy = vy;
  leaf.vz = vz;
  leaf.load = load;
  const w = 4 + Math.min(7, Math.hypot(vx, vy) / (110 * p.l.s));
  leaf.wx = between(rng, -w, w);
  leaf.wy = between(rng, -w, w);
  leaf.wz = between(rng, -w, w) * 0.6;
}

/** The leaves round a point that can be lifted, the open ones first. */
function near(p: Play, x: number, y: number, r: number, deep: number): { i: number; dist: number }[] {
  const out: { i: number; dist: number; rank: number }[] = [];
  p.leaves.forEach((leaf, i) => {
    if (leaf.state !== State.Rest) return;
    const dist = Math.hypot(leaf.x - x, (leaf.y - y) * 1.15) / r;
    if (dist > 1) return;
    const on = covered(p, leaf.slot);
    if (on <= deep) out.push({ i, dist, rank: dist + on * 0.45 });
  });
  return out.sort((a, b) => a.rank - b.rank);
}

/** A kick from below: a splash of leaves. `lean` throws it sideways. */
export function burst(p: Play, x: number, y: number, power = 1, count = 110, lean = 0): number {
  const { s, phone } = p.l;
  const { rng } = p;
  const r = (phone ? 210 : 190) * s;
  const some = near(p, x, y, r, 3).slice(0, count);
  // High enough for the hero it is in, never out of its top.
  const { roof } = p.l;
  const under = roof > 0 && y > roof;
  const high = Math.min(1, (y - (under ? roof : 30 * s)) / (330 * s));
  for (const { i, dist } of some) {
    const leaf = p.leaves[i];
    const out = clamp((leaf.x - x) / r, -1, 1);
    const go = (1010 - 440 * dist) * between(rng, 0.68, 1.12) * power * p.params.wind * s * Math.sqrt(Math.max(0.2, high));
    // Under a line of text it goes to the sides.
    const a = out * (under ? 1.35 : 0.95) + between(rng, -0.3, 0.3) + lean * 0.5;
    launch(p, leaf, Math.sin(a) * go, -Math.cos(a) * go, between(rng, -60, 260) * s, between(rng, 0.2, 0.42), dist * 0.09);
  }
  // Those around it feel it.
  for (const leaf of p.leaves) if (leaf.state === State.Rest && Math.hypot(leaf.x - x, leaf.y - y) < r * 1.7) leaf.stir = Math.max(leaf.stir, 0.9 - Math.hypot(leaf.x - x, leaf.y - y) / (r * 2));
  return some.length;
}

/** The point of the pile nearest to a click. */
export function nearestLeaf(p: Play, x: number, y: number): { x: number; y: number; dist: number } | null {
  let best: { x: number; y: number; dist: number } | null = null;
  for (const slot of p.slots) {
    if (slot.kind !== "heap" && slot.kind !== "drift") continue;
    const dist = Math.hypot(slot.x - x, slot.y - y);
    if (!best || dist < best.dist) best = { x: slot.x, y: slot.y, dist };
  }
  return best;
}

export const heapEnds = (p: Play): [number, number] => {
  const xs = p.slots.filter((q) => q.kind === "heap").map((q) => q.x);
  return [Math.min(...xs) + 40 * p.l.s, Math.max(...xs) - 40 * p.l.s];
};
/** The highest leaf of the heap near `x`. */
export const ridgeAt = (p: Play, x: number): number => Math.min(p.l.floor - 30 * p.l.s, ...p.slots.filter((q) => q.kind === "heap" && Math.abs(q.x - x) < 45 * p.l.s).map((q) => q.y));
