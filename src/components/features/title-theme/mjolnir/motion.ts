/**
 * Mjolnir's motion, pure and tested: the called flight (lift, one eased arc
 * out, a beat in the air, one eased arc back that arrives with weight), the
 * lean of a hammer that will not be lifted (a stiff, damped spring about the
 * corner it tips on), the strap (a damped pendulum driven by its anchor's
 * acceleration and by scrolling), the landing's dip, and the pose those give.
 *
 * Angles: the sprite is drawn upright (head down, handle up); `angle` is its
 * CSS rotation (clockwise positive, y down). Head first = the head points
 * along the velocity: angle = atan2(-vx, vy).
 */

import { clamp, type Point, type Rect } from "../kit/geometry";

export const LIFT_S = 0.42;
export const OUT_S = 0.6;
export const HANG_S = 0.55;
export const BACK_S = 0.6;
/** Most the head leans toward a pull (about 2 degrees). */
export const MAX_LEAN = 0.036;

export type Quad = readonly [Point, Point, Point];

export function quadAt([a, b, c]: Quad, t: number): Point {
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * b.x + t * t * c.x, y: u * u * a.y + 2 * u * t * b.y + t * t * c.y };
}

export function quadTangent([a, b, c]: Quad, t: number): Point {
  return { x: 2 * (1 - t) * (b.x - a.x) + 2 * t * (c.x - b.x), y: 2 * (1 - t) * (b.y - a.y) + 2 * t * (c.y - b.y) };
}

export type Cubic = readonly [Point, Point, Point, Point];

export function cubicAt([a, b, c, d]: Cubic, t: number): Point {
  const u = 1 - t;
  const k0 = u * u * u;
  const k1 = 3 * u * u * t;
  const k2 = 3 * u * t * t;
  const k3 = t * t * t;
  return { x: k0 * a.x + k1 * b.x + k2 * c.x + k3 * d.x, y: k0 * a.y + k1 * b.y + k2 * c.y + k3 * d.y };
}

export function cubicTangent([a, b, c, d]: Cubic, t: number): Point {
  const u = 1 - t;
  return {
    x: 3 * u * u * (b.x - a.x) + 6 * u * t * (c.x - b.x) + 3 * t * t * (d.x - c.x),
    y: 3 * u * u * (b.y - a.y) + 6 * u * t * (c.y - b.y) + 3 * t * t * (d.y - c.y),
  };
}

export const easeInOutCubic = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeInOutSine = (t: number): number => -(Math.cos(Math.PI * clamp(t, 0, 1)) - 1) / 2;
/** Starts from rest, arrives at 2.7x the mean speed: the return lands with weight, never with a jump. */
export const easeArrive = (t: number): number => (t * t + 2 * t * t * t) / 3;

/** The rotation that points the head along (vx, vy). */
export function headFirst(vx: number, vy: number): number {
  return Math.atan2(-vx, vy);
}

/** The shortest turn from a to b, as a target angle near a. */
export function nearAngle(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d;
}

export const clampToRect = (p: Point, r: Rect): Point => ({
  x: clamp(p.x, r.left, r.left + r.width),
  y: clamp(p.y, r.top, r.top + r.height),
});

/** The way out: from where it lifted to the target, bulging up by a fifth of the distance. */
export function outPath(from: Point, to: Point, fly: Rect): Quad {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy) || 1;
  // The perpendicular that points up the screen.
  let nx = -dy / dist;
  let ny = dx / dist;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  const bulge = Math.min(140, dist * 0.22);
  const mid = { x: (from.x + to.x) / 2 + nx * bulge, y: (from.y + to.y) / 2 + ny * bulge };
  return [from, clampToRect(mid, fly), to];
}

/**
 * The way back: a cubic whose last handle is straight above the resting place,
 * so the arc's last third is a fall straight down onto the letter, upright, head first.
 */
export function backPath(from: Point, rest: Point, fly: Rect, minY = fly.top): Cubic {
  const dist = Math.hypot(from.x - rest.x, from.y - rest.y);
  // The fall may start above the flying box where nothing is above it (a phone: `minY` = the layer's top + its reach).
  const top = Math.min(fly.top, minY);
  const drop = Math.max(80, dist * 0.45);
  const above = { x: rest.x, y: Math.max(top, Math.min(rest.y - 40, rest.y - drop)) };
  const mid = { x: (from.x + above.x) / 2, y: Math.max(fly.top, Math.min(from.y, above.y) - dist * 0.12) };
  return [from, mid, above, rest];
}

/**
 * Where a call sends it: the clicked point, kept in the flying box, and moved
 * off any face to the nearest point around it that is clear of every face
 * (`margin` = the hammer's half size). The clamped point when nothing is clear.
 */
export function callTarget(
  p: Point,
  fly: Rect,
  faces: readonly { x: number; y: number; r: number }[],
  margin: number,
  keepOut: readonly Rect[] = []
): Point {
  let q = clampToRect(p, fly);
  // Off the meta row and the buttons: to their right.
  for (const r of keepOut) {
    if (q.x > r.left - margin && q.x < r.left + r.width + margin && q.y > r.top - margin && q.y < r.top + r.height + margin) {
      q = clampToRect({ x: r.left + r.width + margin, y: q.y }, fly);
    }
  }
  const inRect = (c: Point) => keepOut.some((r) => c.x > r.left - margin && c.x < r.left + r.width + margin && c.y > r.top - margin && c.y < r.top + r.height + margin);
  const clear = (c: Point) => !inRect(c) && faces.every((f) => Math.hypot(c.x - f.x, c.y - f.y) >= f.r + margin - 0.5);
  if (clear(q)) return q;
  let best: Point | null = null;
  let bestD = Infinity;
  for (const f of faces) {
    for (const ring of [1, 1.35, 1.8]) {
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        const c = clampToRect({ x: f.x + Math.cos(a) * (f.r + margin) * ring, y: f.y + Math.sin(a) * (f.r + margin) * ring }, fly);
        if (!clear(c)) continue;
        const d = Math.hypot(c.x - q.x, c.y - q.y);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
    }
  }
  return best ?? q;
}

export type Phase = "rest" | "lift" | "out" | "hang" | "back";

export interface Flight {
  phase: Phase;
  /** Seconds into the phase. */
  t: number;
  liftFrom: Point;
  liftTo: Point;
  out: Quad;
  back: Cubic;
  /** Cumulative arc length of `back` at 64 even steps of its parameter (for easing by distance). */
  backLengths: number[];
}

const ARC_STEPS = 64;

/** Pure: cumulative arc lengths of a cubic at ARC_STEPS even parameter steps. */
export function arcTable(c: Cubic): number[] {
  const out = [0];
  let prev = cubicAt(c, 0);
  for (let i = 1; i <= ARC_STEPS; i++) {
    const p = cubicAt(c, i / ARC_STEPS);
    out.push(out[i - 1] + Math.hypot(p.x - prev.x, p.y - prev.y));
    prev = p;
  }
  return out;
}

/** Pure: the parameter at which a cubic has run `share` (0..1) of its length. */
export function paramAtShare(table: readonly number[], share: number): number {
  const total = table[table.length - 1];
  if (total <= 0) return clamp(share, 0, 1);
  const s = clamp(share, 0, 1) * total;
  let i = 1;
  while (i < table.length - 1 && table[i] < s) i++;
  const seg = table[i] - table[i - 1] || 1;
  return (i - 1 + (s - table[i - 1]) / seg) / (table.length - 1);
}

export interface Pose {
  x: number;
  y: number;
  angle: number;
  /** px/s, for the streak. */
  speed: number;
  /** 0 on the letter, 1 clear of it (the contact shadow fades with it). */
  air: number;
}

/** Plans a call from the resting place to `target`. */
export function planFlight(rest: Point, target: Point, fly: Rect, lift: number, minY = fly.top): Flight {
  const liftTo = { x: rest.x, y: Math.max(fly.top, rest.y - lift) };
  const out = outPath(liftTo, target, fly);
  const back = backPath(target, rest, fly, minY);
  return { phase: "lift", t: 0, liftFrom: rest, liftTo, out, back, backLengths: arcTable(back) };
}

const DUR: Record<Exclude<Phase, "rest">, number> = { lift: LIFT_S, out: OUT_S, hang: HANG_S, back: BACK_S };

/** Advances the flight; returns true on the frame it lands. */
export function stepFlight(f: Flight, dt: number): boolean {
  if (f.phase === "rest") return false;
  f.t += dt;
  for (let guard = 0; guard < 5; guard++) {
    const phase = f.phase as Phase;
    if (phase === "rest") return false;
    if (f.t < DUR[phase]) return false;
    f.t -= DUR[phase];
    if (phase === "lift") f.phase = "out";
    else if (phase === "out") f.phase = "hang";
    else if (phase === "hang") f.phase = "back";
    else {
      f.phase = "rest";
      f.t = 0;
      return true;
    }
  }
  return false;
}

const tangentAngle = (q: Quad, t: number) => {
  const v = quadTangent(q, t);
  return headFirst(v.x, v.y);
};

const cubicAngle = (q: Cubic, t: number) => {
  const v = cubicTangent(q, t);
  return headFirst(v.x, v.y);
};

/** The pose along the flight (null at rest: the rest pose is the stand's). */
export function flightPose(f: Flight): Pose | null {
  const outStart = tangentAngle(f.out, 0);
  const outEnd = tangentAngle(f.out, 1);
  const backStart = cubicAngle(f.back, 0);
  switch (f.phase) {
    case "rest":
      return null;
    case "lift": {
      const u = f.t / LIFT_S;
      const e = easeInOutSine(u);
      return {
        x: f.liftFrom.x + (f.liftTo.x - f.liftFrom.x) * e,
        y: f.liftFrom.y + (f.liftTo.y - f.liftFrom.y) * e,
        angle: nearAngle(0, outStart) * easeInOutCubic(clamp((u - 0.15) / 0.85, 0, 1)),
        speed: (Math.abs(f.liftTo.y - f.liftFrom.y) / LIFT_S) * Math.sin(Math.PI * u) * 1.5,
        air: e,
      };
    }
    case "out": {
      const u = f.t / OUT_S;
      const e = easeInOutCubic(u);
      const p = quadAt(f.out, e);
      const v = quadTangent(f.out, e);
      const de = u < 0.5 ? 12 * u * u : 12 * (1 - u) * (1 - u);
      const a0 = nearAngle(0, outStart);
      return { x: p.x, y: p.y, angle: nearAngle(a0, headFirst(v.x, v.y)), speed: (Math.hypot(v.x, v.y) * de) / OUT_S, air: 1 };
    }
    case "hang": {
      const u = f.t / HANG_S;
      const a0 = nearAngle(0, outStart);
      const a1 = nearAngle(a0, outEnd);
      const a2 = nearAngle(a1, backStart);
      const p = f.out[2];
      return { x: p.x, y: p.y - Math.sin(Math.PI * u) * 5, angle: a1 + (a2 - a1) * easeInOutSine(u), speed: 0, air: 1 };
    }
    case "back": {
      const u = f.t / BACK_S;
      // Eased by distance travelled, so it only ever gathers speed into the landing.
      const total = f.backLengths[f.backLengths.length - 1];
      const e = paramAtShare(f.backLengths, easeArrive(u));
      const p = cubicAt(f.back, e);
      const speed = (total * (2 * u + 6 * u * u)) / 3 / BACK_S;
      // From the hang's heading it turns (the short way) onto upright over the first 80%,
      // smoothly, and falls the rest of the way head down.
      const a2 = nearAngle(nearAngle(nearAngle(0, outStart), outEnd), backStart);
      const upright = Math.round(a2 / (Math.PI * 2)) * Math.PI * 2;
      const angle = a2 + (upright - a2) * easeInOutSine(clamp(u / 0.8, 0, 1));
      return { x: p.x, y: p.y, angle, speed, air: 1 - clamp((u - 0.85) / 0.15, 0, 1) };
    }
  }
}

// ---- the navbar ------------------------------------------------------------------------

/** The pommel's position for a pose (it is `reach` above the head's centre along the handle, at `hx` across). */
export function pommelAt(x: number, y: number, angle: number, reach: number, hx = 0): Point {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: x + hx * cos + reach * sin, y: y + hx * sin - reach * cos };
}

/**
 * Pure: the pose's angle, tipped (never flipped) just enough that the handle
 * stays under the navbar's items: while the head's centre is under an item
 * (or within its reach of it, the rule fading out over that margin so the
 * tip is continuous), the pommel keeps 10px under the item.
 */
export function clearOfNav(x: number, y: number, angle: number, reach: number, items: readonly Rect[]): number {
  if (!items.length) return angle;
  const margin = Math.max(30, reach);
  let floor = -Infinity;
  for (const r of items) {
    const out = Math.max(r.left - x, x - (r.left + r.width), 0);
    const w = 1 - smooth(clamp(out / margin, 0, 1));
    if (w <= 0) continue;
    floor = Math.max(floor, r.top + r.height + 10 - (1 - w) * 400);
  }
  if (!Number.isFinite(floor)) return angle;
  // y - reach cos(a) >= floor  =>  cos(a) <= (y - floor) / reach
  const c = clamp((y - floor) / Math.max(1, reach), -1, 1);
  const limit = Math.acos(c);
  const base = Math.round(angle / (Math.PI * 2)) * Math.PI * 2;
  const rel = angle - base;
  if (Math.abs(rel) >= limit) return angle;
  return base + (rel >= 0 ? 1 : -1) * limit;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

// ---- the lean -------------------------------------------------------------------------

export interface Lean {
  angle: number;
  vel: number;
}

/** Stiff and under-damped: it tips toward a pull and settles back with one small rock. */
export function stepLean(l: Lean, target: number, dt: number, k = 190, c = 13): void {
  const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    l.vel += (k * (target - l.angle) - c * l.vel) * h;
    l.angle += l.vel * h;
  }
}

/** The lean a pull asks for: toward its side, at most MAX_LEAN, growing with its sideways length. */
export function leanFor(pullX: number, pullY: number): number {
  const len = Math.hypot(pullX, pullY);
  if (len < 4) return 0;
  return clamp(pullX / 150, -1, 1) * MAX_LEAN * clamp(len / 60, 0, 1);
}

/** How hard the pull is, 0..1. */
export function pullStrength(pullX: number, pullY: number): number {
  return clamp(Math.hypot(pullX, pullY) / 180, 0, 1);
}

/**
 * The head's centre when it leans by `angle` about its bottom corner on that
 * side (rest = the centre upright; half = half the head's width, foot = half its height).
 */
export function leanCentre(rest: Point, angle: number, half: number, foot: number): Point {
  if (angle === 0) return rest;
  const cx = Math.sign(angle) * half;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  // The centre is the corner minus the rotated corner offset.
  return { x: rest.x + cx - (cx * cos - foot * sin), y: rest.y + foot - (cx * sin + foot * cos) };
}

// ---- the strap ------------------------------------------------------------------------

export interface Strap {
  /** Angle from hanging straight down (radians, + = swung to the right). */
  phi: number;
  vel: number;
}

/** A damped pendulum of length `len` px hung from an anchor accelerating by (ax, ay) px/s². */
export function stepStrap(s: Strap, ax: number, ay: number, len: number, dt: number, g = 2600, damping = 2.6): void {
  const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const acc = (-ax * Math.cos(s.phi) - (g - ay) * Math.sin(s.phi)) / Math.max(8, len) - damping * s.vel;
    s.vel += acc * h;
    s.phi += s.vel * h;
  }
  s.phi = clamp(s.phi, -2.6, 2.6);
}

export function strapAtRest(s: Strap): boolean {
  return Math.abs(s.phi) < 0.004 && Math.abs(s.vel) < 0.02;
}

// ---- the landing ----------------------------------------------------------------------

/** The logo's dip after a landing, px: up to `depth` at 60 ms, eased back out by ~0.45 s. */
export function dipAt(t: number, depth = 2): number {
  if (t <= 0) return 0;
  const tau = 0.06;
  const v = depth * (t / tau) * Math.exp(1 - t / tau);
  return v < 0.02 ? 0 : v;
}
