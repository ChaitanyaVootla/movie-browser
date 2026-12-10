/**
 * One web strand: its ends, its life (shot in, swinging to a letter, hanging,
 * caught by the pointer, letting go on scroll, falling when the oldest is
 * dropped) and the shape it has at a moment, as a polyline. Pure: time comes
 * in as seconds, the scene from `layout.ts`, randomness from a seeded rng.
 *
 * The hanging shape is the chord between the ends, bowed down by the sag, plus
 * the string's vibration (`modes.ts`) and a slow breath, all across the chord.
 * Caught, it is a V through the pointer that stretches (and thins) until it
 * slips off past `SLIP_STRETCH`; the V's sine series becomes the vibration.
 */

import type { Point } from "../kit/geometry";
import type { Rng } from "../kit/rng";
import { anchorPoint, swingPoint, type AnchorRef, type ShotPlan, type WebScene } from "./layout";
import { addPluck, addSag, clearModes, createModes, displacement, modesLevel, stepModes, type Modes } from "./modes";

/** Points along a strand (segments + 1). */
export const SAMPLES = 29;
/** Stretch (drawn length / rest length - 1) at which a caught strand slips off the pointer. */
export const SLIP_STRETCH = 0.26;
/** Decay rate of the fundamental (1/s): a pluck is gone in under a second. */
export const GAMMA = 3.9;
export const SHOOT_S = 0.2;
export const INTRO_SHOOT_S = 0.26;
export const SWING_S = 0.85;
export const LETGO_S = 0.45;
export const FALL_S = 2.4;

export type StrandPhase = "shoot" | "swing" | "hang" | "letgo" | "gone" | "fall";

export interface Splat {
  /** Tendril angles (rad) and lengths (px). */
  rays: { a: number; l: number }[];
  r: number;
}

export interface Strand {
  id: number;
  a: AnchorRef;
  b: AnchorRef;
  sag: number;
  phase: StrandPhase;
  /** Start of the phase, s. */
  t0: number;
  modes: Modes;
  /** Fundamental, Hz (set from the span when it starts hanging). */
  f1: number;
  /** A click's shot: where the line's free end flew to and which way it swings down. */
  shot: Pick<ShotPlan, "head" | "clockwise"> | null;
  /** Caught by the pointer: the V's vertex (layer space). */
  grab: Point | null;
  /** Falling: the shape it had when it let go, and its drift. */
  ghost: Float32Array | null;
  drift: number;
  /** Texture: seeded once. */
  breathPhase: number;
  twist: number;
  beads: { s: number; r: number }[];
  dash: number[];
  splatA: Splat;
  splatB: Splat;
  /** Last sampled shape (x, y pairs) and its stretch; read by input and drawing. */
  pts: Float32Array;
  stretch: number;
}

function makeSplat(rng: Rng, r: number): Splat {
  const n = 5 + Math.floor(rng() * 3);
  const rays: Splat["rays"] = [];
  for (let k = 0; k < n; k++) rays.push({ a: (k / n) * Math.PI * 2 + (rng() - 0.5) * 0.9, l: r * (1.1 + rng() * 1.6) });
  return { rays, r };
}

export function createStrand(id: number, a: AnchorRef, b: AnchorRef, sag: number, rng: Rng, lineWidth: number): Strand {
  const beads: Strand["beads"] = [];
  const nb = 2 + Math.floor(rng() * 3);
  for (let k = 0; k < nb; k++) beads.push({ s: 0.14 + rng() * 0.72, r: lineWidth * (0.7 + rng() * 0.65) });
  const dash: number[] = [];
  for (let k = 0; k < 6; k++) dash.push(3 + rng() * 14, 2 + rng() * 9);
  return {
    id,
    a,
    b,
    sag,
    phase: "gone",
    t0: 0,
    modes: createModes(),
    f1: 3,
    shot: null,
    grab: null,
    ghost: null,
    drift: (rng() - 0.5) * 30,
    breathPhase: rng() * Math.PI * 2,
    twist: 0.09 + rng() * 0.05,
    beads,
    dash,
    splatA: makeSplat(rng, lineWidth * 1.3),
    splatB: makeSplat(rng, lineWidth * 1.45),
    pts: new Float32Array(SAMPLES * 2),
    stretch: 0,
  };
}

/** The fundamental for a span: shorter strands ring higher. */
export function fundamental(span: number): number {
  return Math.min(5.5, Math.max(2.4, 1300 / (2 * Math.max(1, span))));
}

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Starts hanging: from a straight line, so it relaxes into its curve (plus an optional pluck at the letter end). */
function startHanging(s: Strand, now: number, A: Point, B: Point, thump: number): void {
  const span = Math.hypot(B.x - A.x, B.y - A.y);
  s.phase = "hang";
  s.t0 = now;
  s.f1 = fundamental(span);
  clearModes(s.modes);
  addSag(s.modes.a, sagDepth(s, A, B, 0), -1);
  if (thump) addPluck(s.modes.a, 0.85, thump);
}

/** At rest in its curve, no motion (reduced motion's still, a re-measure). */
export function hangAtRest(s: Strand, now: number, scene: WebScene): void {
  const A = anchorPoint(scene, s.a);
  const B = anchorPoint(scene, s.b);
  s.phase = "hang";
  s.t0 = now;
  s.shot = null;
  s.grab = null;
  clearModes(s.modes);
  if (A && B) s.f1 = fundamental(Math.hypot(B.x - A.x, B.y - A.y));
}

/** Shoot a strand in straight from its outer end to its letter (load, coming back after a scroll). */
export function shootIn(s: Strand, now: number): void {
  s.ghost = null;
  s.phase = "shoot";
  s.t0 = now;
  s.shot = null;
  s.grab = null;
  clearModes(s.modes);
}

/** A click's line: it shoots in from `plan.tail` (anchor a, where it sticks) to the click, then its free end swings down to the letter. */
export function shootClick(s: Strand, now: number, plan: ShotPlan): void {
  s.phase = "shoot";
  s.t0 = now;
  s.shot = { head: plan.head, clockwise: plan.clockwise };
  s.grab = null;
}

export function letGo(s: Strand, now: number): void {
  if (s.phase === "gone" || s.phase === "letgo" || s.phase === "fall") return;
  s.phase = "letgo";
  s.t0 = now;
  s.grab = null;
}

/** The oldest strand lets go of both ends and drifts down. */
export function dropStrand(s: Strand, now: number): void {
  s.ghost = Float32Array.from(s.pts);
  s.phase = "fall";
  s.t0 = now;
  s.grab = null;
}

/** How deep it hangs: a share of the span, less on a steep chord (gravity runs along it), less with scroll tension. */
export function sagDepth(s: Strand, A: Point, B: Point, tension: number): number {
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const span = Math.hypot(dx, dy);
  const flat = span > 0 ? Math.abs(dx) / span : 1;
  return s.sag * span * (0.35 + 0.65 * flat) * (1 - 0.85 * tension);
}

export interface Air {
  /** Seconds. */
  now: number;
  /** 0..1: the hero scrolling away pulls the strands taut. */
  tension: number;
  /** Breath amplitude, px. */
  breath: number;
}

/** Writes the shape along the chord A-B with a sideways offset function into `out`; returns the drawn length. */
function writeChord(out: Float32Array, A: Point, B: Point, offset: (s: number) => number): number {
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const span = Math.hypot(dx, dy) || 1;
  // The normal on the gravity side (down on screen).
  let nx = -dy / span;
  let ny = dx / span;
  if (ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  let len = 0;
  for (let k = 0; k < SAMPLES; k++) {
    const s = k / (SAMPLES - 1);
    const o = offset(s);
    const x = A.x + dx * s + nx * o;
    const y = A.y + dy * s + ny * o;
    if (k > 0) len += Math.hypot(x - out[k * 2 - 2], y - out[k * 2 - 1]);
    out[k * 2] = x;
    out[k * 2 + 1] = y;
  }
  return len;
}

/** Rest length of a hanging strand (a parabola of depth `sag` over `span`). */
export function restLength(span: number, sag: number): number {
  return span * (1 + (8 / 3) * (sag / Math.max(1, span)) ** 2);
}

/**
 * Advances the strand by dt and writes its shape into `s.pts`. Returns whether
 * it is still moving (false = at rest, apart from the breath).
 */
export function stepStrand(s: Strand, scene: WebScene, air: Air, dt: number): boolean {
  const A = anchorPoint(scene, s.a);
  const B = anchorPoint(scene, s.b);
  if (!A || !B) return false;
  const now = air.now;
  const t = now - s.t0;
  s.stretch = 0;
  if (t < 0) return true; // waiting for its turn (a staggered shot)
  switch (s.phase) {
    case "gone":
      return false;
    case "fall": {
      const g = s.ghost;
      if (!g) return false;
      const k = Math.min(1, t / FALL_S);
      const down = 30 * t + 22 * t * t;
      for (let i = 0; i < SAMPLES; i++) {
        const sx = i / (SAMPLES - 1);
        const sway = Math.sin(t * 2.1 + sx * 3) * 6 * k + s.drift * k * sx;
        s.pts[i * 2] = g[i * 2] + sway;
        s.pts[i * 2 + 1] = g[i * 2 + 1] + down + Math.sin(sx * Math.PI) * 10 * k;
      }
      if (k >= 1) {
        s.phase = "gone";
        return false;
      }
      return true;
    }
    case "shoot": {
      const dur = s.shot ? SHOOT_S : INTRO_SHOOT_S;
      const from = A;
      const to = s.shot ? s.shot.head : B;
      const k = Math.min(1, t / dur);
      const e = easeOut(k);
      const head = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
      writeChord(s.pts, from, head, () => 0);
      if (k >= 1) {
        if (s.shot) {
          s.phase = "swing";
          s.t0 = now;
        } else startHanging(s, now, A, B, 3);
      }
      return true;
    }
    case "swing": {
      const shot = s.shot;
      if (!shot) {
        startHanging(s, now, A, B, 0);
        return true;
      }
      const k = Math.min(1, t / SWING_S);
      const e = easeInOut(k);
      const free = swingPoint(A, shot.head, B, e, shot.clockwise);
      // The rope lags its swinging end: a bow that grows with the swing's speed, and the sag coming in.
      const speed = Math.sin(Math.PI * k);
      const span = Math.hypot(free.x - A.x, free.y - A.y);
      const sag = sagDepth(s, A, free, air.tension) * e;
      const dir = shot.clockwise === false ? -1 : 1;
      writeChord(s.pts, A, free, (u) => 4 * u * (1 - u) * (sag + dir * speed * span * 0.08));
      if (k >= 1) {
        s.shot = null;
        startHanging(s, now, A, B, 4);
      }
      return true;
    }
    case "letgo": {
      const k = Math.min(1, t / LETGO_S);
      const e = easeInOut(k);
      const end = { x: B.x + (A.x - B.x) * e, y: B.y + (A.y - B.y) * e };
      writeChord(s.pts, A, end, (u) => 4 * u * (1 - u) * Math.sin(k * Math.PI * 3) * 6 * (1 - k));
      if (k >= 1) s.phase = "gone";
      return k < 1;
    }
    case "hang":
      break;
  }
  const span = Math.hypot(B.x - A.x, B.y - A.y);
  const sag = sagDepth(s, A, B, air.tension);
  const rest = restLength(span, sag);
  if (s.grab) {
    const g = s.grab;
    const ux = (B.x - A.x) / (span || 1);
    const uy = (B.y - A.y) / (span || 1);
    let nx = -uy;
    let ny = ux;
    if (ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    const s0 = Math.min(0.94, Math.max(0.06, ((g.x - A.x) * ux + (g.y - A.y) * uy) / (span || 1)));
    const d0 = (g.x - A.x) * nx + (g.y - A.y) * ny;
    const pulled = Math.hypot(g.x - A.x, g.y - A.y) + Math.hypot(B.x - g.x, B.y - g.y);
    const keep = Math.max(0, 1 - Math.max(0, pulled / rest - 1) * 4);
    writeChord(s.pts, A, B, (u) => (u < s0 ? (d0 * u) / s0 : (d0 * (1 - u)) / (1 - s0)) + 4 * sag * u * (1 - u) * keep);
    s.stretch = Math.max(0, pulled / rest - 1);
    return true;
  }
  stepModes(s.modes, dt, s.f1, GAMMA);
  const breath = air.breath * (1 - air.tension);
  const w1 = air.now * 0.83 + s.breathPhase;
  const b1 = Math.sin(w1) * 0.7 + Math.sin(w1 * 0.57 + 1.3) * 0.3;
  const b2 = Math.sin(w1 * 1.31 + 2.1) * 0.25;
  const breathSag = 1 + (breath > 0 ? 0.06 * Math.sin(w1 * 0.71 + 0.4) : 0);
  const len = writeChord(s.pts, A, B, (u) => {
    const p = Math.sin(Math.PI * u);
    return 4 * sag * breathSag * u * (1 - u) + displacement(s.modes, u) + breath * (b1 * p + b2 * Math.sin(2 * Math.PI * u));
  });
  s.stretch = Math.max(0, len / rest - 1);
  return modesLevel(s.modes, s.f1) > 0.12;
}

/** Catches the strand at the pointer. */
export function catchStrand(s: Strand, p: Point): void {
  if (s.phase !== "hang") return;
  s.grab = { x: p.x, y: p.y };
}

/**
 * The pointer let go of a caught strand (it slipped off, or rested, or left):
 * the V's shape, less the hanging curve, becomes the vibration. Returns the size
 * of the release (its largest amplitude, px) for the neighbours.
 */
export function releaseStrand(s: Strand, scene: WebScene, tension: number): number {
  const g = s.grab;
  s.grab = null;
  const A = anchorPoint(scene, s.a);
  const B = anchorPoint(scene, s.b);
  if (!g || !A || !B) return 0;
  const span = Math.hypot(B.x - A.x, B.y - A.y) || 1;
  const ux = (B.x - A.x) / span;
  const uy = (B.y - A.y) / span;
  let nx = -uy;
  let ny = ux;
  if (ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  const s0 = Math.min(0.94, Math.max(0.06, ((g.x - A.x) * ux + (g.y - A.y) * uy) / span));
  const d0 = (g.x - A.x) * nx + (g.y - A.y) * ny;
  const sag = sagDepth(s, A, B, tension);
  const rest = restLength(span, sag);
  const pulled = Math.hypot(g.x - A.x, g.y - A.y) + Math.hypot(B.x - g.x, B.y - g.y);
  const keep = Math.max(0, 1 - Math.max(0, pulled / rest - 1) * 4);
  clearModes(s.modes);
  addPluck(s.modes.a, s0, d0);
  addSag(s.modes.a, sag, keep - 1);
  return Math.abs(d0 - 4 * sag * s0 * (1 - s0));
}

/** A neighbour of a released strand takes a share of the swing, as a push. */
export function kick(s: Strand, size: number): void {
  if (s.phase !== "hang" || s.grab) return;
  const w = 2 * Math.PI * s.f1;
  s.modes.v[0] += size * w;
  s.modes.v[1] -= size * 0.4 * w * 2;
}

/** A small shiver that runs along the strand from one end and dies. */
export function shiver(s: Strand, rng: Rng): void {
  if (s.phase !== "hang" || s.grab) return;
  const nearB = rng() < 0.5;
  addPluck(s.modes.a, nearB ? 0.93 : 0.07, (rng() < 0.5 ? -1 : 1) * (2.6 + rng() * 1.6));
}

/** Distance from p to the strand's last shape, and the s (0..1) where it is closest. */
export function nearestOnStrand(s: Strand, p: Point): { d: number; s: number } {
  let best = Infinity;
  let bestS = 0;
  for (let k = 0; k < SAMPLES - 1; k++) {
    const x0 = s.pts[k * 2];
    const y0 = s.pts[k * 2 + 1];
    const dx = s.pts[k * 2 + 2] - x0;
    const dy = s.pts[k * 2 + 3] - y0;
    const l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? Math.min(1, Math.max(0, ((p.x - x0) * dx + (p.y - y0) * dy) / l2)) : 0;
    const d = Math.hypot(x0 + dx * t - p.x, y0 + dy * t - p.y);
    if (d < best) {
      best = d;
      bestS = (k + t) / (SAMPLES - 1);
    }
  }
  return { d: best, s: bestS };
}

function cross(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

/** The pointer's move p -> q passed through the strand's last shape. */
export function crossedStrand(s: Strand, p: Point, q: Point): boolean {
  for (let k = 0; k < SAMPLES - 1; k++) {
    const x0 = s.pts[k * 2];
    const y0 = s.pts[k * 2 + 1];
    const x1 = s.pts[k * 2 + 2];
    const y1 = s.pts[k * 2 + 3];
    const d1 = cross(x0, y0, x1, y1, p.x, p.y);
    const d2 = cross(x0, y0, x1, y1, q.x, q.y);
    const d3 = cross(p.x, p.y, q.x, q.y, x0, y0);
    const d4 = cross(p.x, p.y, q.x, q.y, x1, y1);
    if (d1 * d2 < 0 && d3 * d4 < 0) return true;
  }
  return false;
}

/** Whether the strand is in a phase drawn on screen. */
export function visible(s: Strand): boolean {
  return s.phase !== "gone";
}

/** Rest check for the run: no vibration left. */
export function quiet(s: Strand): boolean {
  return s.phase === "gone" || (s.phase === "hang" && !s.grab && modesLevel(s.modes, s.f1) <= 0.12);
}
