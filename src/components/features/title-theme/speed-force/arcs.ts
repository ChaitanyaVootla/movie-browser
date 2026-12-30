/** The standing discharge: arcs that crawl over the letters, up the trail and round the bolt at his ear. */
import { between, createRng, type Point, type Rng } from "../kit";
import { aroundFace, type Face } from "./suit";
import { crawl, nearest, type Loop } from "./contour";
import { strike, type Guide } from "./bolt";
import { pathAt, type RunPath } from "./path";
import { cutSegments, pasteSegments, type Segments } from "./segments";

export interface Arc {
  guide: Guide;
  /** Length of the guide, px. */
  length: number;
  /** Seconds since it struck, how long it burns, how fast it grows (px/s). */
  t: number;
  life: number;
  speed: number;
  gain: number;
  width: number;
  twigs: number;
  seed: number;
  salt: number;
  nextStrike: number;
  flicker: number;
  /** What still glows in its place until it strikes (t < 0). */
  before?: Arc;
  /** How closely it keeps to its line, 1 = free lightning. */
  loose: number;
  /** The pieces of its last strike, and what they were made for. */
  kept?: Float32Array;
  keptSalt?: number;
  keptHead?: number;
}
export type Slot = "suit" | "arm" | "trail" | "left" | "right" | "ear";

export interface ArcWorld {
  loops: readonly Loop[];
  /** Top left of the letters in layer space. */
  origin: Point;
  /** The logo's own bolt. */
  bolt: Point;
  path: RunPath;
  ear: { x: number; y: number; r: number };
  suit: readonly Point[][];
  face: Face;
  k: number;
}

/** What a dead arc leaves on the eye. */
export const AFTER = 0.5;

const lengthOf = (g: Guide): number => {
  let l = 0;
  for (let i = 3; i < g.length; i += 3) l += Math.hypot(g[i] - g[i - 3], g[i + 1] - g[i - 2]);
  return l;
};
function born(guide: Guide, rng: Rng, o: Partial<Arc>): Arc {
  return { guide, length: lengthOf(guide), t: 0, life: 0.6, speed: 900, gain: 1, width: 1.1, twigs: 2, seed: rng() * 50, salt: rng() * 1e6, nextStrike: 0, flicker: 1, loose: 1, ...o };
}

export function newArc(slot: Slot, w: ArcWorld, rng: Rng, power = 1): Arc | null {
  const { k } = w;
  if (slot === "suit" || slot === "arm") {
    // From the bolt at his ear along the edges of the suit.
    const lines = w.suit.filter((l) => l.length > 3);
    if (!lines.length) return null;
    const line = lines[(slot === "suit" ? (rng() < 0.5 ? 0 : 2) : rng() < 0.5 ? 1 : 3) % lines.length];
    const whole = line.flatMap((p) => [p.x, p.y, 0]);
    const part = upTo(whole, lengthOf(whole) * between(rng, 0.6, 1));
    return born(part, rng, { speed: 1250 * k, life: between(rng, 0.45, 0.75), gain: 0.9 * power, width: 0.95 * Math.max(0.75, k), twigs: 3.4, loose: 0.42 });
  }
  if (slot === "trail") {
    // Out of the emblem, down the light he left, to the title.
    const from = w.path.exitFrom - between(rng, 0, 160) * k;
    const guide: Guide = [];
    const lift = between(rng, -9, 9) * k;
    for (let s = w.path.length - 6; s >= from; s -= 16) {
      const p = pathAt(w.path, s);
      guide.push(p.x, p.y + lift, p.depth);
    }
    return guide.length > 8 ? born(guide, rng, { speed: 1900 * k, life: between(rng, 0.5, 0.75), gain: 0.95 * power, width: 1.2 * Math.max(0.8, k), twigs: 2.4 }) : null;
  }
  if (slot === "ear") {
    // Off the emblem, backwards over the cowl: never towards the face.
    const a = Math.PI * between(rng, 0.86, 1.42);
    const { x, y, r } = w.ear;
    const guide: Guide = [x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, 0];
    const reach = between(rng, 1.6, 4.4) * r * (0.7 + 0.3 * power);
    let b = a;
    for (let i = 1; i <= 6; i++) {
      b += (Math.PI - b) * 0.16 + (rng() - 0.5) * 0.35;
      guide.push(guide[i * 3 - 3] + (Math.cos(b) * reach) / 6, guide[i * 3 - 2] + (Math.sin(b) * reach) / 6, 0);
    }
    return born(guide, rng, { speed: 1500 * k, life: between(rng, 0.3, 0.55), gain: 0.85 * power, width: 0.95 * Math.max(0.8, k), twigs: 4 });
  }
  if (!w.loops.length) return null;
  const dir = slot === "left" ? -1 : 1;
  const start = { x: w.bolt.x - w.origin.x + dir * 30 * k, y: w.bolt.y - w.origin.y + between(rng, -14, 10) * k };
  const guide = crawl(w.loops, start.x, start.y, dir, between(rng, 150, 330) * k * (0.8 + 0.2 * power), 46 * k, rng);
  if (guide.length < 12) return null;
  for (let i = 0; i < guide.length; i += 3) {
    guide[i] += w.origin.x;
    guide[i + 1] += w.origin.y;
  }
  guide.unshift(w.bolt.x + dir * 12 * k, w.bolt.y, 0);
  return born(guide, rng, { speed: 780 * k, life: between(rng, 0.5, 0.85), gain: power, width: 1.15 * Math.max(0.75, k), twigs: 2.6 });
}

/** The first `length` px of a guide. */
export function upTo(g: Guide, length: number): Guide {
  let l = 0;
  for (let i = 3; i < g.length; i += 3) {
    const d = Math.hypot(g[i] - g[i - 3], g[i + 1] - g[i - 2]);
    if (l + d > length) {
      const t = (length - l) / (d || 1);
      return [...g.slice(0, i), g[i - 3] + (g[i] - g[i - 3]) * t, g[i - 2] + (g[i + 1] - g[i - 2]) * t, g[i - 1]];
    }
    l += d;
  }
  return g;
}

/** Steps and draws one arc; false once only its afterimage is left. */
export function drawArc(a: Arc, o: Segments, dt: number, k: number): boolean {
  a.t += dt;
  if (a.t < 0) {
    if (a.before) drawArc(a.before, o, dt, k);
    return true;
  }
  if (a.t >= a.nextStrike && a.t < a.life) {
    a.nextStrike = a.t + 0.035 + 0.06 * createRng(a.salt)();
    a.salt = (a.salt * 1.37 + 11) % 1e6;
    a.flicker = 0.7 + 0.6 * createRng(a.salt)();
  }
  const dying = Math.max(0, a.t - a.life);
  const left = AFTER + (1 - AFTER) * Math.exp(-dying / 0.13);
  const head = Math.min(a.length, a.speed * (a.t + 0.02));
  // Between two strikes the channel stands still: only its brightness is new.
  if (!a.kept || a.keptSalt !== a.salt || a.keptHead !== head) {
    const from = o.n;
    strike(o, head < a.length ? upTo(a.guide, head) : a.guide, createRng(a.salt), {
      width: a.width, gain: 1, hue: 0, rough: 0.2 * a.loose, seed: a.seed, phase: Math.min(a.t, a.life) * 5,
      bend: 34 * k, twigs: a.twigs, twigLen: 20 * k, tail: 0.35, pinStart: true,
    });
    a.kept = cutSegments(o, from);
    a.keptSalt = a.salt;
    a.keptHead = head;
    o.n = from;
  }
  pasteSegments(o, a.kept, a.gain * a.flicker * left, Math.min(0.16, dying));
  return dying < 0.55;
}

/** The nearest point of his suit, or the emblem: it is where the lightning lives. */
function nearestOnHim(w: ArcWorld, x: number, y: number): { x: number; y: number; d: number } {
  let best = { x: w.ear.x - w.ear.r * 0.4, y: w.ear.y, d: Math.hypot(w.ear.x - x, w.ear.y - y) * 0.6 };
  for (const line of w.suit) {
    for (const p of line) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < best.d) best = { x: p.x, y: p.y, d };
    }
  }
  return best;
}

/** Arcs from the nearest metal, the trail and the man to the visitor's pointer. Returns how near it is, 0..1. */
export function reachFor(o: Segments, w: ArcWorld, x: number, y: number, salt: number, clock: number, reach: number): number {
  const rng = createRng(salt);
  const from: { x: number; y: number; d: number }[] = [];
  const [lx, ly] = [x - w.origin.x, y - w.origin.y];
  for (const dx of [0, -46 * w.k, 52 * w.k]) {
    const at = nearest(w.loops, lx + dx, ly);
    if (!at) break;
    const p = w.loops[at.loop];
    const [px, py] = [p[at.i * 2] + w.origin.x, p[at.i * 2 + 1] + w.origin.y];
    from.push({ x: px, y: py, d: Math.hypot(px - x, py - y) });
  }
  const { path } = w;
  let best: { x: number; y: number; d: number } | null = null;
  for (let s = path.trailFrom; s < path.length; s += 14) {
    const p = pathAt(path, s);
    const d = Math.hypot(p.x - x, p.y - y);
    if (!best || d < best.d) best = { x: p.x, y: p.y, d };
  }
  if (best) from.push(best);
  from.push(nearestOnHim(w, x, y));
  let near = 0;
  for (const [i, f] of from.entries()) {
    const n = 1 - f.d / reach;
    if (n <= 0) continue;
    near = Math.max(near, n);
    if (i > 0 && rng() < 0.35) continue;
    const side = (rng() - 0.5) * 0.5 * f.d;
    const [mx, my] = [(f.x + x) / 2 - ((y - f.y) / (f.d || 1)) * side, (f.y + y) / 2 + ((x - f.x) / (f.d || 1)) * side];
    strike(o, aroundFace([f.x, f.y, 0, mx, my, 0, x, y, 0], w.face), rng, {
      width: (i ? 0.8 : 1.25) * Math.max(0.8, w.k), gain: (0.35 + 0.8 * Math.min(1, n * 1.6)) * (i ? 0.6 : 1), hue: 0, rough: 0.24, seed: i * 5.1, phase: clock * 6,
      bend: 40 * w.k, twigs: 3.4, twigLen: 22 * w.k, tail: 0.75, pinStart: true, pinEnd: true,
    });
  }
  return near;
}
