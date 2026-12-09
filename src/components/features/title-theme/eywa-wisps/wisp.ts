/**
 * One atokirina' (woodsprite, a seed of the Tree of Souls), swimming the way
 * the seeds do in the film: like a tiny jellyfish. A hot core and 24 to 30
 * hair-fine filaments rising from it into an open umbrella.
 *
 * It swims in strokes (art direction, Dec 9 2026):
 * 1. Snap (0.22 to 0.30 s, ease-out): the umbrella closes from 70 to 22
 *    degrees and the core jumps forward along its axis by 0.9 to 1.3 bell
 *    widths, and it flares (60% on the core, a brighter halo).
 * 2. Glide (1.8 to 3.6 s): it coasts and slows under drag (speed halves
 *    every 0.6 s) while the umbrella reopens over 1.2 s; then it sinks gently
 *    (0.4 bell widths a second) and sways, until the next snap.
 * 3. The filament tips follow late (`chains.ts`).
 *
 * Rhythm: 2.0 to 4.2 s between snaps, 20% doubles (a weaker second snap
 * 0.35 s later), 12% darts (the axis turns 50 to 110 degrees in 0.15 s, then
 * a 1.8x snap), 10% skips (it just hangs and sinks for a long beat). The axis
 * leans within 35 degrees of up, so it holds its height against the sinking.
 *
 * Where it swims (goal, mode) is the controller's (`behaviour.ts`). Pure
 * simulation; CSS px and seconds; `stepWisp` advances one fixed 60 Hz step.
 */

import {
  FILAMENT_NODES,
  filamentShape,
  lengthsFromTargets,
  makeChain,
  relax,
  shiftChain,
  snap,
  type Chain,
} from "./chains";

export { FILAMENT_NODES, type Chain };

const DEG = Math.PI / 180;
export const OPEN = 70 * DEG;
export const CLOSED = 22 * DEG;
const STARTLE_CLOSED = 15 * DEG;
const BREATH_LOW = 62 * DEG;
/** Speed halves every 0.6 s. */
const DRAG_TAU = 0.6 / Math.LN2;
/** The push is given over this long at the start of a snap (fast start, no teleport). */
const PUSH_S = 0.06;
/** While the umbrella shuts the water brakes the push hard: most of a stroke's travel is the snap. */
const SNAP_BRAKE_S = 0.08;
const REOPEN_S = 1.2;
const LEAN = 35 * DEG;
const CURIOUS_LEAN = 165 * DEG;
const HURRY_LEAN = 120 * DEG;
const STEP_S = 1 / 60;

export type DepthKind = "near" | "mid" | "far";

/**
 * Per depth: bell width as a share of the hero height, brightness, speed, parallax, scroll
 * lag. The bells are 1.7x the art direction's 7 / 4.5 / 2.8% (controller review, Dec 9
 * 2026: at those sizes they read as specks on a 1440 hero).
 */
export const DEPTHS: Record<DepthKind, { bell: number; bright: number; speed: number; soft: boolean; parallax: number; lag: number; filaments: number }> = {
  near: { bell: 0.12, bright: 1, speed: 1, soft: true, parallax: 10, lag: 1, filaments: 30 },
  mid: { bell: 0.075, bright: 0.9, speed: 1, soft: false, parallax: 6, lag: 0.65, filaments: 28 },
  far: { bell: 0.045, bright: 0.45, speed: 0.6, soft: false, parallax: 3, lag: 0.35, filaments: 24 },
};

export type WispMode = "roam" | "curious" | "settle" | "flee";
type Phase = "glide" | "turn" | "snap";

export interface Wisp {
  kind: DepthKind;
  /** Bell width when open, CSS px. */
  bw: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Axis of the umbrella, radians from straight up (clockwise). */
  heading: number;
  turnV: number;
  /** The heading it is easing toward between snaps. */
  aim: number;
  homeX: number;
  homeY: number;
  goalX: number;
  goalY: number;
  mode: WispMode;
  /** Far from home (after a scatter): stronger, more frequent strokes. */
  hurry: boolean;
  phase: Phase;
  phaseT: number;
  /** A fast turn before a dart or a startle. */
  turnFrom: number;
  turnTo: number;
  turnDur: number;
  /** The snap to come (after a turn) or under way. */
  snapDur: number;
  snapClosed: number;
  snapStrength: number;
  /** Speed the current snap's push adds, px/s; spent over PUSH_S. */
  push: number;
  /** Umbrella spread from the axis, radians. */
  spread: number;
  spreadFrom: number;
  untilSnap: number;
  doubleIn: number;
  /** The snap's flare: +60% on the core and a brighter halo, decays after. */
  coreBoost: number;
  /** One flash on a click. */
  flash: number;
  glow: number;
  fade: number;
  spin: number;
  sway: number;
  azimuth: Float32Array;
  /** Each filament's share of the spread (a few inner ones fill the umbrella). */
  tilt: Float32Array;
  filaments: Chain[];
}

export interface WispStyle {
  /** Liveliness (params.drift): stroke rate. */
  drift: number;
  /** Under water: longer glides, a slower rhythm. */
  sea: boolean;
  /** Fewer filaments (phones). */
  lean: boolean;
}

export interface Steer {
  /** Seconds since start. */
  t: number;
  random: () => number;
  /** Would a calm stroke landing here rest on the title, the text or a face? (the controller's map) */
  blocked?: (x: number, y: number) => boolean;
}

export function createWisp(
  at: { x: number; y: number },
  kind: DepthKind,
  bellWidth: number,
  style: WispStyle,
  random: () => number
): Wisp {
  const d = DEPTHS[kind];
  const n = style.lean ? Math.max(20, d.filaments - 4) : d.filaments;
  const azimuth = new Float32Array(n);
  const tilt = new Float32Array(n);
  const filaments: Chain[] = [];
  // Open spread 70°, with the curve the tips reach ~80°: the umbrella is ~1.6 filament lengths wide.
  const length = bellWidth / 1.6;
  for (let i = 0; i < n; i++) {
    azimuth[i] = (i / n) * Math.PI * 2 + (random() - 0.5) * 0.3;
    tilt[i] = i % 5 === 0 ? 0.25 + random() * 0.35 : 0.8 + random() * 0.2;
    const len = length * (0.85 + random() * 0.3);
    filaments.push(makeChain(FILAMENT_NODES, len / (FILAMENT_NODES - 1), at.x, at.y));
  }
  const heading = (random() - 0.5) * 0.4;
  return {
    kind,
    bw: bellWidth,
    x: at.x,
    y: at.y,
    vx: 0,
    vy: 0,
    heading,
    turnV: 0,
    aim: heading,
    homeX: at.x,
    homeY: at.y,
    goalX: at.x,
    goalY: at.y,
    mode: "roam",
    hurry: false,
    phase: "glide",
    phaseT: REOPEN_S,
    turnFrom: 0,
    turnTo: 0,
    turnDur: 0,
    snapDur: 0.26,
    snapClosed: CLOSED,
    snapStrength: 1,
    push: 0,
    spread: OPEN,
    spreadFrom: OPEN,
    untilSnap: 0.3 + random() * 2,
    doubleIn: -1,
    coreBoost: 0,
    flash: 0,
    glow: 1,
    fade: 0,
    spin: random() * Math.PI * 2,
    sway: random() * Math.PI * 2,
    azimuth,
    tilt,
    filaments,
  };
}

function easeOut(u: number): number {
  return 1 - (1 - u) * (1 - u);
}
function easeInOut(u: number): number {
  return 0.5 - 0.5 * Math.cos(Math.PI * u);
}
function wrap(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * The stroke's shape for a unit push: how far the core travels during a snap
 * of `dur` seconds (pushed over PUSH_S, then braked hard while the umbrella
 * shuts) and in all, coast included. Integrated with the same steps as
 * `stepWisp`, so the jump comes out at the length asked for.
 */
function unitStroke(dur: number): { snap: number; total: number } {
  let v = 0;
  let x = 0;
  let snapX = 0;
  for (let t = 0; t < dur + 6 * DRAG_TAU; t += STEP_S) {
    if (t < PUSH_S) v += (1 / PUSH_S) * 2 * (1 - t / PUSH_S) * STEP_S;
    v *= Math.exp(-STEP_S / DRAG_TAU);
    if (t >= PUSH_S && t < dur) v *= Math.exp(-STEP_S / SNAP_BRAKE_S);
    x += v * STEP_S;
    if (t < dur) snapX = x;
  }
  return { snap: snapX, total: x };
}
const UNIT = unitStroke(0.26);

/** Total travel of a full-strength stroke, coast included, px (to size strokes to a distance). */
export function strokeReach(w: Wisp): number {
  return 1.1 * w.bw * DEPTHS[w.kind].speed * (UNIT.total / UNIT.snap);
}

function beginSnap(w: Wisp, strength: number, closed: number, random: () => number) {
  w.phase = "snap";
  w.phaseT = 0;
  w.snapDur = 0.22 + random() * 0.08;
  w.snapClosed = closed;
  w.spreadFrom = w.spread;
  // The core jumps J bell widths during the snap itself.
  const jump = (0.9 + random() * 0.4) * w.bw * strength * DEPTHS[w.kind].speed;
  w.push = jump / unitStroke(w.snapDur).snap;
  w.coreBoost = 0.6;
}

function beginTurn(w: Wisp, to: number, dur: number, strength: number, closed: number) {
  w.phase = "turn";
  w.phaseT = 0;
  w.turnFrom = w.heading;
  // Headings live in (-180°, 180°]: a plain difference turns through "up", never
  // through pointing down (a jellyfish rights itself the short way round its top).
  w.turnTo = wrap(to);
  w.turnDur = dur;
  w.snapStrength = strength;
  w.snapClosed = closed;
}

function period(w: Wisp, style: WispStyle, random: () => number): number {
  let s = w.mode === "curious" || w.hurry ? 0.9 + random() * 0.6 : 2 + random() * 2.2;
  if (style.sea) s *= 1.15;
  return s / Math.max(0.3, style.drift);
}

/** The heading a stroke aims at: toward the goal, leaning at most 35° (curious: further). */
function aimAt(w: Wisp, random: () => number): number {
  const dx = w.goalX - w.x;
  const dy = w.goalY - w.y;
  const to = Math.hypot(dx, dy) > 2 ? Math.atan2(dx, -dy) : 0;
  const lean = w.mode === "curious" ? CURIOUS_LEAN : w.hurry ? HURRY_LEAN : LEAN;
  return clamp(to, -lean, lean) + (random() - 0.5) * 0.14;
}

/** The next stroke: a snap, a double, a dart, or a skipped beat. */
function stroke(w: Wisp, style: WispStyle, steer: Steer) {
  const random = steer.random;
  w.aim = aimAt(w, random);
  const reach = strokeReach(w);
  const lands = (a: number, k: number) =>
    !!steer.blocked && steer.blocked(w.x + Math.sin(a) * reach * k, w.y - Math.cos(a) * reach * k);
  const r = random();
  const calm = w.mode === "roam" && !w.hurry;
  if (calm && r < 0.1) {
    w.untilSnap = 5; // hang and sink for a long beat
    return;
  }
  // Strokes hold its height: above its goal it just hangs and sinks, and looks again soon.
  if (calm && w.y < w.goalY - 0.5 * w.bw) {
    w.untilSnap = 0.7 + random() * 0.8;
    return;
  }
  // A dart: a change of mind, the axis swings first, then a hard snap.
  const dx = w.goalX - w.x;
  const side = Math.abs(dx) > w.bw ? Math.sign(dx) : random() < 0.5 ? -1 : 1;
  const amount = (50 + random() * 60) * DEG;
  // Never swing round past pointing down: take the other side instead.
  const dartTo = Math.abs(w.heading + side * amount) > 150 * DEG ? w.heading - side * amount : w.heading + side * amount;
  if (calm && r < 0.22 && !lands(dartTo, 1.8)) {
    beginTurn(w, dartTo, 0.15, 1.8, CLOSED);
  } else if (calm && lands(w.heading, 1.25)) {
    // This snap would land it on the title, the text or a face: turn to a clear side
    // during a short hang, then try again.
    w.aim = [w.aim, -w.aim, 0].find((a) => !lands(a, 1)) ?? 0;
    w.untilSnap = 0.6 + random() * 0.5;
    return;
  } else {
    let strength = 1;
    if (w.mode === "curious" || w.hurry) {
      // Come over in two to four strokes, each re-aimed: turn to the target, then
      // snap; the last one sized to arrive (a glide covers strength × reach).
      const dist = Math.hypot(w.goalX - w.x, w.goalY - w.y);
      strength = dist < reach * 1.2 ? (dist * 0.8) / reach : dist / (1.8 * reach);
      strength = clamp(strength, 0.08, 2.6);
      beginTurn(w, w.aim, 0.22 + Math.abs(wrap(w.aim - w.heading)) * 0.12, strength, CLOSED);
    } else {
      beginSnap(w, strength, CLOSED, random);
      // A double, unless the two snaps together would carry it onto the title, text or a face.
      if (random() < 0.2 && !(calm && lands(w.heading, 1.9))) w.doubleIn = 0.35;
    }
  }
  w.untilSnap = period(w, style, random);
}

/** A flick passed close: one hard snap directly away (direction `awayX/awayY`). */
export function startle(w: Wisp, awayX: number, awayY: number, strength: number) {
  w.mode = "flee";
  w.doubleIn = -1;
  beginTurn(w, Math.atan2(awayX, -awayY), 0.12, strength, STARTLE_CLOSED);
  w.untilSnap = 3.6; // then a long glide
}

/** A click: one flash, then the startle. */
export function scatterFrom(w: Wisp, awayX: number, awayY: number, strength: number) {
  w.flash = 1;
  startle(w, awayX, awayY, strength);
}

/** Snaps every filament onto its rest shape (the still frame, and the first frame). */
export function settleWisp(w: Wisp) {
  w.filaments.forEach((c, i) => {
    c.x[0] = w.x;
    c.y[0] = w.y;
    filamentShape(c, w.azimuth[i] + w.spin, w.spread * w.tilt[i], w.heading);
    lengthsFromTargets(c);
    snap(c);
  });
}

/**
 * Advances one 60 Hz step. The body always steps; its filaments advance only
 * when `chainSteps` > 0, covering that many steps at once.
 */
export function stepWisp(w: Wisp, style: WispStyle, steer: Steer, chainSteps = 1) {
  const dt = STEP_S;
  const random = steer.random;
  const tau = DRAG_TAU * (style.sea ? 1.2 : 1);
  w.spin += 0.05 * dt;

  if (w.mode === "settle") {
    // Hangs by the visitor: no snaps, the umbrella breathes open, a soft lag after the pointer.
    w.phase = "glide";
    w.push = 0;
    w.doubleIn = -1;
    const breath = (OPEN + BREATH_LOW) / 2 + ((OPEN - BREATH_LOW) / 2) * Math.cos((steer.t * Math.PI) / 2.4);
    w.spread += (breath - w.spread) * 0.06;
    const k = 7;
    w.vx += ((w.goalX - w.x) * k - 2 * Math.sqrt(k) * w.vx) * dt;
    w.vy += ((w.goalY - w.y) * k - 2 * Math.sqrt(k) * w.vy) * dt;
    // It rights itself and hangs upright, swaying a little.
    w.aim = 0;
    const want = 4 * DEG * Math.sin(steer.t * 0.7 + w.sway);
    w.turnV += (2.5 * (want - w.heading) - 2 * Math.sqrt(2.5) * w.turnV) * dt;
    w.heading += w.turnV * dt;
  } else {
    if (w.doubleIn >= 0 && w.phase !== "turn") {
      // A double: the second, weaker snap 0.35 s after the first began.
      w.doubleIn -= dt;
      if (w.doubleIn < 0) {
        w.doubleIn = -1;
        beginSnap(w, 0.6, CLOSED, random);
      }
    }
    if (w.phase === "turn") {
      w.phaseT += dt;
      const u = Math.min(1, w.phaseT / w.turnDur);
      w.heading = w.turnFrom + (w.turnTo - w.turnFrom) * easeInOut(u);
      w.turnV = 0;
      if (u >= 1) {
        // After a dart or a startle the axis rights itself in the glide; a curious one keeps aiming.
        w.aim = w.mode === "curious" || w.hurry ? w.heading : clamp(w.heading, -LEAN, LEAN);
        beginSnap(w, w.snapStrength, w.snapClosed, random);
      }
    } else if (w.phase === "snap") {
      w.phaseT += dt;
      const u = Math.min(1, w.phaseT / w.snapDur);
      w.spread = w.spreadFrom + (w.snapClosed - w.spreadFrom) * easeOut(u);
      if (u >= 1) {
        w.phase = "glide";
        w.phaseT = 0;
        w.spreadFrom = w.spread;
      }
    } else {
      w.phaseT += dt;
      w.spread = w.spreadFrom + (OPEN - w.spreadFrom) * easeInOut(Math.min(1, w.phaseT / REOPEN_S));
      w.untilSnap -= dt;
      if (w.phase === "glide" && w.untilSnap <= 0 && w.phaseT > 0.2) {
        if (w.mode === "flee") w.mode = "roam";
        stroke(w, style, steer);
      }
    }
    // Push: fast start, spent within PUSH_S.
    if (w.phase === "snap" && w.phaseT < PUSH_S) {
      const u = w.phaseT / PUSH_S;
      const a = (w.push / PUSH_S) * 2 * (1 - u);
      w.vx += Math.sin(w.heading) * a * dt;
      w.vy -= Math.cos(w.heading) * a * dt;
    }
    // Between snaps the axis eases toward its aim, swaying a few degrees.
    if (w.phase === "glide") {
      const want = w.aim + 3 * DEG * Math.sin(steer.t * 0.8 + w.sway);
      const k = 3;
      w.turnV += (k * (want - w.heading) - 2 * Math.sqrt(k) * w.turnV) * dt;
      w.heading += w.turnV * dt;
    }
    // Drag (and the hard brake while the umbrella shuts), and a gentle sink.
    let decay = Math.exp(-dt / tau);
    if (w.phase === "snap" && w.phaseT >= PUSH_S) decay *= Math.exp(-dt / SNAP_BRAKE_S);
    w.vx *= decay;
    w.vy = w.vy * decay + ((0.4 * w.bw * DEPTHS[w.kind].speed) / tau) * dt;
  }
  w.x += w.vx * dt;
  w.y += w.vy * dt;
  w.heading = wrap(w.heading);

  // Light: the core brightens 30% on a snap; 20% while it sits with the visitor.
  w.coreBoost = w.phase === "snap" ? 0.6 : w.coreBoost * Math.exp(-dt / 0.3);
  w.flash *= Math.exp(-dt / 0.45);
  const target = 1 + (w.mode === "settle" ? 0.2 : 0);
  w.glow += (target - w.glow) * 0.05;
  if (w.fade < 1) w.fade = Math.min(1, w.fade + dt / 1.6);

  if (chainSteps <= 0) return;
  for (let i = 0; i < w.filaments.length; i++) {
    const c = w.filaments[i];
    c.x[0] = w.x;
    c.y[0] = w.y;
    filamentShape(c, w.azimuth[i] + w.spin, w.spread * w.tilt[i], w.heading);
    lengthsFromTargets(c);
    relax(c, 0.83, 0.5, 0.13, chainSteps);
  }
}

/** Moves the core only (scroll lag): the filaments trail after it. */
export function nudgeWisp(w: Wisp, dy: number) {
  w.y += dy;
}

/** Moves the whole sprite, filaments included. */
export function shiftWisp(w: Wisp, dx: number, dy: number) {
  w.x += dx;
  w.y += dy;
  for (const c of w.filaments) shiftChain(c, dx, dy);
}

/** Is filament `i` on the front of the umbrella (facing the viewer)? */
export function filamentFacing(w: Wisp, i: number): number {
  return Math.cos(w.azimuth[i] + w.spin);
}
