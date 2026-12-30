/** Press and his lightning is in your hand; what the hand draws hangs in the air until he runs it. */
import { between, clamp, createRng, smoothstep, type Point } from "../kit";
import type { ArcWorld } from "./arcs";
import { strike, type Guide } from "./bolt";
import { nearest } from "./contour";
import { pathAt, type RunPath } from "./path";
import { addSegment, LIGHT, type Segments } from "./segments";
import { aroundFace, clearOfFace } from "./suit";

export interface Hold {
  /** The hand. */
  x: number;
  y: number;
  /** The middle of the channel: it swings after the hand. */
  mx: number;
  my: number;
  vx: number;
  vy: number;
  points: Point[];
  length: number;
  /** Seconds held. */
  t: number;
  salt: number;
  saltAt: number;
}

const belly = (w: ArcWorld, x: number, y: number): Point => ({ x: (w.ear.x + x) / 2, y: (w.ear.y + y) / 2 - Math.abs(x - w.ear.x) * 0.1 });

export function startHold(w: ArcWorld, x: number, y: number): Hold {
  const [hx, hy] = clearOfFace(x, y, w.face);
  const b = belly(w, hx, hy);
  return { x: hx, y: hy, mx: b.x, my: b.y, vx: 0, vy: 0, points: [{ x: hx, y: hy }], length: 0, t: 0, salt: 1, saltAt: 0 };
}

export function dragHold(h: Hold, w: ArcWorld, x: number, y: number): void {
  [h.x, h.y] = clearOfFace(x, y, w.face);
  const last = h.points[h.points.length - 1];
  const d = Math.hypot(h.x - last.x, h.y - last.y);
  if (d < 5) return;
  h.points.push({ x: h.x, y: h.y });
  h.length += d;
  // A line longer than a few titles lets go of its oldest end.
  while (h.length > 2800 * w.k && h.points.length > 3) {
    const [a, b] = h.points;
    h.length -= Math.hypot(b.x - a.x, b.y - a.y);
    h.points.shift();
  }
}

/** The channel from his ear to the hand, the forks to the letters, the light in the hand. Returns the charge, 0..1. */
export function drawHold(o: Segments, h: Hold, w: ArcWorld, dt: number, clock: number): number {
  const { k, ear } = w;
  const thick = Math.max(0.8, k);
  h.t += dt;
  const b = belly(w, h.x, h.y);
  h.vx += ((b.x - h.mx) * 190 - h.vx * 13) * dt;
  h.vy += ((b.y - h.my) * 190 - h.vy * 13) * dt;
  h.mx += h.vx * dt;
  h.my += h.vy * dt;
  if (clock >= h.saltAt) {
    h.saltAt = clock + 0.045;
    h.salt = (h.salt * 1.31 + 7.7) % 1e6;
  }
  const rng = createRng(Math.floor(h.salt * 97));
  const charge = smoothstep(0, 1.3, h.t);
  const flicker = 0.78 + 0.5 * rng();
  const far = Math.hypot(h.x - ear.x, h.y - ear.y);
  const dir = Math.atan2(h.my - ear.y, h.mx - ear.x);
  const strands = far > 70 * k ? 3 : 1;
  for (let i = 0; i < strands; i++) {
    const main = i === 1 || strands === 1;
    const a = dir + (i - 1) * 0.5;
    const spread = (i - 1) * Math.min(46 * k, far * 0.12);
    const [sx, sy] = [ear.x + Math.cos(a) * ear.r * 0.7, ear.y + Math.sin(a) * ear.r * 0.7];
    const [cx, cy] = [h.mx * 2 - (sx + h.x) / 2, h.my * 2 - (sy + h.y) / 2 + spread];
    const g: Guide = [];
    for (let j = 0; j <= 14; j++) {
      const t = j / 14;
      const u = 1 - t;
      g.push(u * u * sx + 2 * u * t * cx + t * t * h.x, u * u * sy + 2 * u * t * cy + t * t * h.y, 0);
    }
    strike(o, aroundFace(g, w.face), rng, {
      width: (main ? 1.75 : 0.85) * thick, gain: (main ? 1.35 : 0.62) * flicker * (0.85 + 0.35 * charge), hue: main ? 0 : 0.12, rough: 0.27, seed: i * 4.7 + 2, phase: clock * 6,
      bend: 74 * k, twigs: main ? 3.4 : 2.2, twigLen: 36 * k, tail: 0.92, pinStart: true, pinEnd: true,
    });
  }
  // Whatever letter is nearest takes the rest of it.
  for (const [i, dx] of [0, -70 * k, 84 * k].entries()) {
    const at = nearest(w.loops, h.x - w.origin.x + dx, h.y - w.origin.y);
    if (!at) break;
    const loop = w.loops[at.loop];
    const p = { x: loop[at.i * 2] + w.origin.x, y: loop[at.i * 2 + 1] + w.origin.y };
    const reach = 1 - Math.hypot(p.x - h.x, p.y - h.y) / (330 * Math.max(0.6, k));
    if (reach <= 0 || (i > 0 && rng() < 0.3)) continue;
    const g = clamp(reach * 2.2, 0.25, 1) * (i ? 0.55 : 1) * flicker;
    const side = between(rng, -0.12, 0.12);
    strike(o, aroundFace([h.x, h.y, 0, (h.x + p.x) / 2 + (p.y - h.y) * side, (h.y + p.y) / 2 - (p.x - h.x) * side, 0, p.x, p.y, 0], w.face), rng, {
      width: (i ? 0.8 : 1.2) * thick, gain: g, hue: 0, rough: 0.26, seed: i * 3.1 + 9, phase: clock * 8, bend: 44 * k, twigs: 3, twigLen: 24 * k, tail: 0.85, pinStart: true, pinEnd: true,
    });
    addSegment(o, p.x - 6, p.y, p.x + 6, p.y, 16 * k, 16 * k, g * 0.9, g * 0.9, LIGHT, 0);
  }
  // A small star of it in the hand.
  const star = (13 + 15 * charge) * thick;
  for (let i = 0; i < 6; i++) {
    const a = rng() * Math.PI * 2;
    const l = star * between(rng, 0.7, 1.7);
    strike(o, [h.x, h.y, 0, h.x + Math.cos(a) * l * 0.5, h.y + Math.sin(a) * l * 0.5, 0, h.x + Math.cos(a + 0.3) * l, h.y + Math.sin(a + 0.3) * l, 0], rng, {
      width: 0.8, gain: 0.8 * flicker, hue: 0, rough: 0.35, seed: i, phase: clock * 9, bend: 18, twigs: 5, twigLen: 8, tail: 0.1, pinStart: true,
    });
  }
  const core = (3 + 2.5 * charge) * thick;
  addSegment(o, h.x - 1, h.y, h.x + 1, h.y, core, core, 1.5 * flicker, 1.5 * flicker, 0, 0);
  addSegment(o, h.x - 8, h.y, h.x + 8, h.y, 26 * k, 26 * k, 0.9, 0.9, LIGHT, 0);
  return charge;
}

/** offset px, half width, brightness, hue */
const THREADS: readonly (readonly [number, number, number, number])[] = [
  [1, 0.7, 0.62, 0],
  [5, 0.55, 0.4, 0.05],
  [-5, 0.75, 0.6, 1],
  [11, 0.55, 0.34, 1],
  [-10, 0.5, 0.26, 0.1],
  [16, 0.5, 0.16, 0],
  [-16, 0.5, 0.2, 1],
];
/** One bundle of red and gold threads through the points `at(i)`; `along` is the distance at each. */
function threads(o: Segments, n: number, at: (i: number) => Point, gain: (i: number) => number, along: (i: number) => number, k: number): void {
  for (const [off, width, g0, hue] of THREADS) {
    let last: [number, number, number] | null = null;
    for (let i = 0; i < n; i++) {
      const p = at(i);
      const q = at(Math.min(n - 1, i + 1));
      const back = at(Math.max(0, i - 1));
      const l = Math.hypot(q.x - back.x, q.y - back.y) || 1;
      const d = (off + Math.sin(along(i) / (88 * k) + off) * 5 + Math.sin(along(i) / (37 * k) + off * 2.1) * 1.6) * Math.max(0.6, k);
      const now: [number, number, number] = [p.x - ((q.y - back.y) / l) * d, p.y + ((q.x - back.x) / l) * d, g0 * gain(i) * (0.62 + 0.38 * Math.sin(along(i) / (110 * k) + off * 1.7))];
      if (last && (last[2] > 0.01 || now[2] > 0.01)) addSegment(o, last[0], last[1], now[0], now[1], width, width, last[2], now[2], hue, 0);
      last = now;
    }
  }
}

/** The line in the air while the hand draws it. */
export function drawnLine(o: Segments, h: Hold, clock: number, k: number): void {
  const n = h.points.length;
  if (n < 2) return;
  threads(o, n, (i) => h.points[i], (i) => 0.85 * smoothstep(0, 9, i) * (0.6 + (0.4 * i) / n), (i) => i * 8, k);
  crackle(o, h.points, Math.floor(h.salt * 31), clock, 0.62, k);
}
/** The charge that still runs along a line in the air. */
function crackle(o: Segments, line: readonly Point[], salt: number, clock: number, gain: number, k: number): void {
  if (line.length < 4) return;
  const rng = createRng(salt);
  // From the far end to the hand: it dies out where the line began.
  const g = line.flatMap((p) => [p.x, p.y, 0]);
  const back: Guide = [];
  for (let i = g.length - 3; i >= 0; i -= 3) back.push(g[i], g[i + 1], 0);
  strike(o, back, rng, { width: 0.9 * Math.max(0.8, k), gain: gain * between(rng, 0.7, 1.2), hue: 0, rough: 0.17, seed: 5.5, phase: clock * 4, bend: 46 * k, twigs: 1.5, twigLen: 20 * k, tail: 0.05 });
}

/** The same line under his feet: it waits for him, flares as he passes and burns out behind him. */
export function drawnTrack(o: Segments, path: RunPath, at: number, fade: number, salt: number, clock: number, k: number): void {
  const step = 12;
  const n = Math.floor((path.drawnTo - path.drawnFrom) / step);
  if (n < 2 || fade < 0.02) return;
  const s = (i: number) => path.drawnFrom + i * step;
  const ends = (i: number) => smoothstep(0, 9, i) * (1 - smoothstep(n - 7, n - 1, i));
  threads(o, n, (i) => pathAt(path, s(i)), (i) => fade * ends(i) * (s(i) > at ? 0.8 : 1.4 * Math.exp((s(i) - at) / (620 * k))), s, k);
  const ahead: Point[] = [];
  for (let i = n - 1; i >= 0 && s(i) > at; i--) ahead.push(pathAt(path, s(i)));
  crackle(o, ahead, salt, clock, 0.6 * fade, k);
}
