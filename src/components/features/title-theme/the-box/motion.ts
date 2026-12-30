/** What the box does, pure: a blade line runs down the tape, one flap lifts on black, waits, drops, and never quite shuts again. */
import { clamp, smoothstep, stepSpring, type Spring } from "../kit";

export type Phase = "shut" | "cut" | "hold" | "pop" | "lift" | "wait" | "drop";
export interface BoxState {
  phase: Phase;
  /** Seconds in the phase. */
  t: number;
  /** How far the blade has run along the tape, 0..1. */
  cut: number;
  /** The flap's angle, radians, and its speed while it drops. */
  lift: Spring;
  /** The angle it rests at: 0 while taped, a crack once it was cut. */
  ajar: number;
  /** The thing inside settling: a hair of slide (share of the width) and of lean (radians). */
  slide: Spring;
  lean: Spring;
  rest: number;
}
export const LIFT = 1.12;
export const AJAR = 0.045;
const CUT_S = 0.95;
const HOLD_S = 0.3;
const POP = 0.13;
const LIFT_S = 1.05;
const WAIT_S = 1.1;

export const createBox = (): BoxState => ({ phase: "shut", t: 0, cut: 0, lift: { x: 0, v: 0 }, ajar: 0, slide: { x: 0, v: 0 }, lean: { x: 0, v: 0 }, rest: 0 });

/** A click: the first one cuts the tape; later ones only lift the flap. */
export function open(s: BoxState): boolean {
  if (s.phase !== "shut") return false;
  s.phase = s.cut < 1 ? "cut" : "hold";
  s.t = s.cut < 1 ? 0 : HOLD_S * 0.7;
  return true;
}
/** Something inside settles: `side` -1 or 1. It ends a hair from where it stood. */
export function settle(s: BoxState, side: number, force = 1): void {
  s.slide.v += side * 0.4 * force;
  s.lean.v += side * 0.8 * force;
  s.rest = clamp(s.rest + side * 0.006 * force, -0.012, 0.012);
}
const enter = (s: BoxState, phase: Phase) => {
  s.phase = phase;
  s.t = 0;
};
/** One step. Returns true while anything moves. */
export function stepBox(s: BoxState, dt: number): boolean {
  s.t += dt;
  if (s.phase === "cut") {
    // The hand starts slowly, then pulls.
    s.cut = Math.max(s.cut, smoothstep(0, 1, s.t / CUT_S) * 0.4 + 0.6 * clamp(s.t / CUT_S, 0, 1) ** 2);
    if (s.t >= CUT_S) {
      s.cut = 1;
      enter(s, "hold");
    }
  } else if (s.phase === "hold") {
    if (s.t >= HOLD_S) enter(s, "pop");
  } else if (s.phase === "pop") {
    // The glue lets go: a small jump, then nothing for a moment.
    stepSpring(s.lift, POP, dt, 3.2, 0.55);
    if (s.t >= 0.5) enter(s, "lift");
  } else if (s.phase === "lift") {
    const k = clamp(s.t / LIFT_S, 0, 1);
    s.lift.x = POP + (LIFT - POP) * (k * k * (3 - 2 * k));
    s.lift.v = 0;
    if (k >= 1) enter(s, "wait");
  } else if (s.phase === "wait") {
    if (s.t >= WAIT_S) enter(s, "drop");
  } else if (s.phase === "drop") {
    s.ajar = AJAR;
    // Falls about its hinge, held back a little by the air under it, and claps once.
    s.lift.v -= (13 * Math.cos(s.lift.x) + 2.2 * s.lift.v) * dt;
    s.lift.x += s.lift.v * dt;
    if (s.lift.x <= AJAR && s.lift.v < 0) {
      s.lift.x = AJAR;
      if (Math.abs(s.lift.v) > 0.9) {
        settle(s, 1, 0.5);
        s.lift.v *= -0.24;
      } else {
        s.lift.v = 0;
        enter(s, "shut");
      }
    }
  }
  stepSpring(s.slide, s.rest, dt, 5.5, 0.32);
  stepSpring(s.lean, 0, dt, 6.5, 0.26);
  const still = Math.abs(s.slide.x - s.rest) < 0.0008 && Math.abs(s.slide.v) < 0.01 && Math.abs(s.lean.x) < 0.0008 && Math.abs(s.lean.v) < 0.01;
  return s.phase !== "shut" || !still;
}

/** Object point -> canvas shares (0..1, y down), for the shader kit's camera. `rot` is what `rotation()` returns. */
export function project(p: readonly [number, number, number], rot: readonly number[], cam: number, zoom: number): { x: number; y: number } {
  const row = (i: number) => rot[i] * p[0] + rot[i + 1] * p[1] + rot[i + 2] * p[2];
  const k = cam / (cam - row(6));
  return { x: 0.5 + (row(0) * k * zoom) / 2, y: 0.5 - (row(3) * k * zoom) / 2 };
}
