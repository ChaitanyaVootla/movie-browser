/**
 * The block as a heavy thing in the air: held, turned, thrown, knocked. Pure (seconds, css px, y down on the
 * page; turning in spin.ts' space). It brakes by itself, comes home and always ends in a pose that shows three faces.
 */
import { clamp, smoothstep, type Point } from "../kit/geometry";
import { toOutline, type Scene } from "./layout";
import { advance, nearestRest, REST, towards, type Quat, type Vec3 } from "./spin";

export interface Body {
  /** Offset from its place. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  q: Quat;
  /** Angular velocity, rad/s. */
  w: [number, number, number];
  hand: Hand | null;
  /** Seconds since it was let go. */
  free: number;
}
interface Hand {
  /** Where it was taken, and the hand's way since. */
  from: Point;
  at: Point;
  offset: Point;
  vx: number;
  vy: number;
  /** Where on the block (shares of its reach). */
  grip: Point;
  /** How long the hand has been still. */
  still: number;
}

const FASTEST = 11;
const HARDEST = 1500;

export const createBody = (): Body => ({ x: 0, y: 0, vx: 0, vy: 0, q: REST, w: [0, 0, 0], hand: null, free: 9 });

export function take(b: Body, s: Scene, x: number, y: number): void {
  const grip = { x: (x - s.x - b.x) / s.reach, y: (y - s.y - b.y) / s.reach };
  b.hand = { from: { x, y }, at: { x, y }, offset: { x: b.x, y: b.y }, vx: 0, vy: 0, grip, still: 0 };
}
export function pull(b: Body, x: number, y: number, vx: number, vy: number): void {
  if (!b.hand) return;
  if (Math.hypot(x - b.hand.at.x, y - b.hand.at.y) > 1.5) b.hand.still = 0;
  Object.assign(b.hand, { at: { x, y }, vx: clamp(vx, -HARDEST, HARDEST), vy: clamp(vy, -HARDEST, HARDEST) });
}
/** Lets go. Returns how hard it was thrown, px/s. */
export function letGo(b: Body): number {
  const h = b.hand;
  if (!h) return 0;
  b.hand = null;
  b.free = 0;
  if (h.still > 0.09) return 0;
  const k = 0.62;
  b.vx = h.vx * k;
  b.vy = h.vy * k;
  return Math.hypot(h.vx, h.vy);
}
/** A push at a point of it (page px from its middle): it gives way and turns about the point. */
export function hit(b: Body, dx: number, dy: number, fx: number, fy: number, reach: number): void {
  b.vx += fx;
  b.vy += fy;
  const k = 1 / reach;
  add(b, [(fy * k) * 0.9 - (dy * k) * 1.1, (fx * k) * 0.9 - (dx * k) * 1.1, -((dx * fy - dy * fx) * k * k) * 0.8]);
}
export function add(b: Body, w: Vec3): void {
  for (let i = 0; i < 3; i++) b.w[i] = clamp(b.w[i] + w[i], -FASTEST, FASTEST);
}

/** How far the block follows a hand that went `d` px: first it only turns, then it comes along. */
export const follow = (d: number, reach: number): number => 0.3 + 0.55 * smoothstep(reach * 0.35, reach * 1.7, d);

/** Nobody is ever covered: it slides along the people's outline. */
function keepOff(b: Body, s: Scene): void {
  const far = (x: number, y: number) => toOutline(s.x + x, s.y + y, s.people);
  const least = Math.min(s.reach * 0.95, far(0, 0));
  for (let i = 0; i < 3; i++) {
    const d = far(b.x, b.y);
    if (d >= least) return;
    const [gx, gy] = [far(b.x + 1, b.y) - far(b.x - 1, b.y), far(b.x, b.y + 1) - far(b.x, b.y - 1)];
    const l = Math.hypot(gx, gy) || 1;
    const [nx, ny] = [gx / l, gy / l];
    b.x += nx * (least - d);
    b.y += ny * (least - d);
    const into = Math.min(0, b.vx * nx + b.vy * ny);
    b.vx -= nx * into;
    b.vy -= ny * into;
  }
}

/** Soft walls keep it in the picture. */
function wall(at: number, v: number, lo: number, hi: number): number {
  if (at < lo) return (lo - at) * 150 - Math.min(0, v) * 14;
  if (at > hi) return (hi - at) * 150 - Math.max(0, v) * 14;
  return 0;
}

/** One step. Returns true while it moves. */
export function stepBody(b: Body, s: Scene, dt: number): boolean {
  if (dt <= 0) return true;
  const { hand, w } = b;
  if (hand) {
    hand.still += dt;
    const [dx, dy] = [hand.at.x - hand.from.x, hand.at.y - hand.from.y];
    const f = follow(Math.hypot(dx, dy), s.reach);
    const [tx, ty] = [clamp(hand.offset.x + dx * f, s.walls.left - s.x, s.walls.right - s.x), clamp(hand.offset.y + dy * f, s.walls.top - s.y, s.walls.bottom - s.y)];
    b.vx += ((tx - b.x) * 150 - b.vx * 21) * dt;
    b.vy += ((ty - b.y) * 150 - b.vy * 21) * dt;
    const live = Math.exp(-hand.still * 14);
    const [vx, vy] = [(hand.vx * live) / s.reach, (hand.vy * live) / s.reach];
    const rim = clamp(Math.hypot(hand.grip.x, hand.grip.y), 0, 1);
    const to: Vec3 = [vy * 1.15, vx * 1.15, -(hand.grip.x * vy - hand.grip.y * vx) * rim];
    const k = 1 - Math.exp(-dt * 10);
    for (let i = 0; i < 3; i++) w[i] += (clamp(to[i], -FASTEST, FASTEST) - w[i]) * k;
  } else {
    b.free += dt;
    // First it only brakes, then its place draws it home.
    const home = smoothstep(0.12, 1, b.free);
    const drag = 2.4 + 3.2 * home;
    b.vx += (-b.x * 13 * home - b.vx * drag + wall(b.x + s.x, b.vx, s.walls.left, s.walls.right)) * dt;
    b.vy += (-b.y * 13 * home - b.vy * drag + wall(b.y + s.y, b.vy, s.walls.top, s.walls.bottom)) * dt;
    const speed = Math.hypot(...w);
    const settle = 1 - smoothstep(0.5, 1.7, speed);
    const way = settle > 0 ? towards(b.q, nearestRest(b.q)) : ([0, 0, 0] as const);
    for (let i = 0; i < 3; i++) w[i] += (way[i] * 4.2 * settle - w[i] * (0.62 + 2.7 * settle)) * dt;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  keepOff(b, s);
  b.q = advance(b.q, w, dt);
  if (hand) return true;
  const left = towards(b.q, nearestRest(b.q));
  return Math.hypot(b.vx, b.vy) > 1.2 || Math.hypot(b.x, b.y) > 0.6 || Math.hypot(...w) > 0.012 || Math.hypot(...left) > 0.02;
}
