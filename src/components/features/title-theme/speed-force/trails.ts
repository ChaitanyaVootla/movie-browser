/** What he leaves in the air, written as line pieces: long-exposure streaks, lightning off his body, sparks. */
import { between, clamp, createRng, smoothstep, type Point, type Rng } from "../kit";
import { ANCHORS } from "./body";
import { strike, type Guide } from "./bolt";
import { pathAt, type RunPath } from "./path";
import { addSegment, cutSegments, LIGHT, pasteSegments, type Segments } from "./segments";

/** offset from the middle of the bundle (px), half width, brightness, hue, phase */
const FILAMENTS: readonly (readonly [number, number, number, number, number])[] = [
  [-2, 0.95, 0.8, 0, 0.3],
  [3, 0.7, 0.5, 0, 2.1],
  [-11, 0.65, 0.34, 0, 4.4],
  [-19, 0.55, 0.2, 0, 1.7],
  [8, 0.75, 0.62, 1, 1.2],
  [14, 1.1, 0.4, 1, 5.3],
  [21, 0.6, 0.34, 1, 2.8],
  [-6, 0.6, 0.3, 0.3, 0.9],
  [17, 0.55, 0.2, 0, 3.9],
  [27, 0.55, 0.16, 0.2, 5.9],
  [5, 5.5, 0.1, 1, 3.3],
];

/**
 * The light that stays between runs: from behind the letters up to his ear, in fine braided
 * strands like the ones painted in the still. Every piece knows its distance, so a run can draw it again.
 */
export function layTrail(o: Segments, path: RunPath, k: number): void {
  const [from, to] = [path.trailFrom, path.length];
  const step = 12;
  for (const [off, width, gain, hue, ph] of FILAMENTS) {
    let last: { x: number; y: number; g: number; w: number } | null = null;
    for (let s = from; s <= to; s += step) {
      const p = pathAt(path, s);
      const q = pathAt(path, s + 4);
      const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const [nx, ny] = [-(q.y - p.y) / l, (q.x - p.x) / l];
      const open = 0.4 + 1.15 * smoothstep(from + 330 * k, from + 700 * k, s) * (1 - 0.8 * smoothstep(to - 330 * k, to - 40 * k, s));
      const wave = Math.sin(s / (190 * k) + ph) * 7 + Math.sin(s / (83 * k) + ph * 2.3) * 2.4;
      const d = (off * 1.15 + wave) * open * k;
      const g =
        gain *
        smoothstep(from, from + 230 * k, s) *
        (1 - 0.8 * smoothstep(to - 26 * k, to, s)) *
        (0.55 + 0.45 * Math.sin(s / (170 * k) + ph * 3.1));
      const now = { x: p.x + nx * d, y: p.y + ny * d, g: Math.max(0, g), w: width * Math.max(0.75, k) * (0.8 + 0.3 * Math.sin(s / 90 + ph)) };
      if (last) addSegment(o, last.x, last.y, now.x, now.y, last.w, now.w, last.g, now.g, hue, p.depth, s);
      last = now;
    }
  }
}

/** Where he is and how he stands in one frame. */
export interface Runner {
  s: number;
  /** Body height on screen at scale 1, px. */
  tall: number;
}

/** The streaks his bright edges burn into the frame, back along the way he came. */
export function burnStreaks(o: Segments, path: RunPath, r: Runner, reach: number, gain: number, k: number, red = 0): void {
  for (const [i, [ax, ay]] of ANCHORS.entries()) {
    const hue = red || (i % 3 === 1 ? 1 : i % 3 === 2 ? 0.35 : 0);
    const swing = i === 0 || i === 1 || i === 3 ? 0.055 : 0.012;
    const far = reach * (0.62 + 0.38 * Math.abs(Math.sin(i * 2.4)));
    const s0 = r.s + ax * r.tall * 0.8;
    let [lx, ly, lg, lw] = [0, 0, 0, 0];
    // Finer near him, where the eye is.
    for (let d = 0; d <= far; d += Math.min(28, 14 + d * 0.03)) {
      const s = s0 - d;
      if (s < 0) break;
      const p = pathAt(path, s);
      const y = p.y + (ay + swing * Math.sin(s / (24 * k) + i)) * r.tall * p.scale;
      const g = gain * (i % 2 ? 0.42 : 0.6) * Math.pow(1 - d / far, 1.6) * Math.min(1, d / 20 + 0.3);
      const w = (0.7 + 0.5 * (i % 3)) * Math.max(0.8, k);
      if (d > 0) addSegment(o, lx, ly, p.x, y, lw, w, lg, g, hue, p.depth);
      lx = p.x;
      ly = y;
      lg = g;
      lw = w;
    }
  }
}

/** Forked lightning from feet, fists, shoulder and ear, thrown back along the path. */
export function bodyLightning(o: Segments, path: RunPath, r: Runner, salt: number, clock: number, gain: number, k: number, floor: number, red = 0): void {
  const rng = createRng(salt);
  for (const [i, [ax, ay]] of ANCHORS.entries()) {
    if (rng() < 0.16) continue;
    const reach = between(rng, 130, 430) * k;
    const guide: Guide = [];
    const s0 = r.s + ax * r.tall * 0.8;
    const lift = between(rng, -0.12, 0.12);
    for (let d = r.tall * 0.24; d <= reach; d += 24) {
      const s = s0 - d;
      if (s < 0) break;
      const p = pathAt(path, s);
      guide.push(p.x, p.y + (ay * (1 + 0.25 * Math.sin(d / 70 + i)) + (lift * d) / reach) * r.tall * p.scale, p.depth);
      const at = guide.length - 2;
      if (guide[at] > floor - 5 * k) guide[at] = floor - 5 * k;
    }
    if (guide.length < 9) continue;
    const big = i % 3 === 0 ? 1 : 0.7;
    strike(o, guide, rng, {
      width: (0.75 + 0.75 * big) * Math.max(0.8, k), gain: gain * big * between(rng, 0.75, 1.25), hue: red, rough: 0.25, seed: i * 3.3 + 1, phase: clock * 7,
      bend: 62 * k, twigs: 2.6, twigLen: 34 * k, tail: 0.12, pinStart: true,
      // The thin ones are coarser: nobody sees their finest twigs at his speed.
    }, i % 3 ? 1 : 0);
  }
}

/** The lightning he wears: struck anew every second frame, in between it moves along with him. */
export interface Worn extends Point {
  kept: Float32Array | null;
}
export function wornLightning(w: Worn, o: Segments, path: RunPath, r: Runner, salt: number, clock: number, gain: number, k: number, floor: number, red = 0): void {
  const { x, y } = pathAt(path, r.s);
  if (w.kept) {
    pasteSegments(o, w.kept, 1, red, x - w.x, y - w.y);
    w.kept = null;
    return;
  }
  const from = o.n;
  bodyLightning(o, path, r, salt, clock, gain, k, floor, red);
  Object.assign(w, { x, y, kept: cutSegments(o, from) });
}

/** The light he throws on everything near. */
export function bodyLight(o: Segments, x: number, y: number, tall: number, depth: number, gain: number): void {
  addSegment(o, x - tall * 0.2, y + tall * 0.1, x + tall * 0.2, y - tall * 0.2, tall * 0.2, tall * 0.2, gain, gain, LIGHT, depth);
}

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 1 new .. 0 cold. */
  heat: number;
  cool: number;
}
export function addSparks(list: Spark[], rng: Rng, n: number, x: number, y: number, vx: number, vy: number, spread: number): void {
  for (let i = 0; i < n && list.length < 90; i++) {
    const a = rng() * Math.PI * 2;
    const v = spread * Math.pow(rng(), 1.5);
    list.push({ x, y, vx: vx * rng() + Math.cos(a) * v, vy: vy * rng() + Math.sin(a) * v - spread * 0.15, heat: between(rng, 0.7, 1), cool: between(rng, 0.8, 2.4) });
  }
}
/** Falls, bounces once in a while on `floor`, cools from white-gold to red. */
export function stepSparks(list: Spark[], o: Segments, dt: number, floor: number, k: number): void {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.vy += 760 * k * dt;
    const drag = Math.exp(-1.5 * dt);
    p.vx *= drag;
    p.vy *= drag;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y > floor && p.vy > 0) {
      p.y = floor;
      p.vy *= -0.35;
      p.vx *= 0.6;
    }
    p.heat -= p.cool * dt;
    if (p.heat <= 0) {
      list.splice(i, 1);
      continue;
    }
    const tail = 0.018;
    const g = clamp(p.heat * 1.5, 0, 1);
    addSegment(o, p.x - p.vx * tail, p.y - p.vy * tail, p.x, p.y, 0.5, 0.75, g * 0.2, g, clamp(0.75 - p.heat, 0, 0.8), 0);
  }
}
