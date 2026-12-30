/** What the note and the unseen hand do: pure state, places in note widths (u right, v down from its top left corner). */
import { clamp, smoothstep, springAtRest, stepSpring, type Spring } from "../kit";
import { penAt, type Script } from "./hand";
import { PEN_LENGTH } from "./meshes";

type Act = { kind: "write"; part: number; speed: number } | { kind: "wait"; s: number } | { kind: "fresh" };
export interface Desk {
  /** The note on top and the one under it, if any. */
  note: number;
  under: number | null;
  /** The clock of the note on top. */
  written: number;
  /** Parts written so far (lines, then names). */
  done: number;
  acts: Act[];
  /** Seconds in the current act. */
  t: number;
  /** Height of the new note over the wall while it comes in. */
  height: number;
  tip: { u: number; v: number; up: number };
  /** The hand: it follows the point lazily, so the barrel swings a little behind the letters. */
  handU: Spring;
  handV: Spring;
  lift: Spring;
  left: Spring;
  right: Spring;
  swing: Spring;
  ripple: number;
}
const spring = (x = 0): Spring => ({ x, v: 0 });
/** How it hangs, radians: down on its free side. */
export const HANG = -0.062;
/** Seconds the pen takes to get out of the way of a fresh note. */
const AWAY = 0.2;
/** Lines on a note before the names. */
export const LINES = 4;

export function createDesk(script: Script, lines: number): Desk {
  const at = penAt(script, script.parts[lines - 1].to);
  return {
    note: 0,
    under: null,
    written: script.parts[lines - 1].to,
    done: lines,
    acts: [],
    t: 0,
    height: 0,
    tip: { u: at.u, v: at.v, up: 0.05 },
    handU: spring(at.u),
    handV: spring(at.v),
    lift: spring(0.1),
    left: spring(),
    right: spring(0.16),
    swing: spring(),
    ripple: 0,
  };
}
export const busy = (d: Desk): boolean => d.acts.length > 0;
export const signed = (d: Desk): boolean => d.done >= LINES + 2;

/** Writes the lines up to `upTo` (1-based count of parts). */
export function writeUpTo(d: Desk, upTo: number, speed: number): void {
  for (let p = d.done + d.acts.filter((a) => a.kind === "write").length; p < upTo; p++) {
    d.acts.push({ kind: "write", part: p, speed: p >= LINES ? speed * 1.7 : speed });
    d.acts.push({ kind: "wait", s: p >= LINES - 1 ? 0.2 : 0.1 });
  }
}
/** A click: the last vow and both names; on a signed note, a fresh one goes over it. */
export function press(d: Desk): boolean {
  if (busy(d)) return false;
  if (!signed(d)) writeUpTo(d, LINES + 2, 1.05);
  else d.acts.push({ kind: "fresh" });
  d.t = 0;
  return true;
}
/** The pointer: the nearer lower corner comes up. `x`, `y` = where it is on the note, `near` 0..1, `speed` px/s. */
export function brush(d: Desk, x: number, y: number, near: number, speed: number): { left: number; right: number } {
  d.swing.v += clamp(speed / 3000, 0, 0.4) * near * 0.12;
  d.lift.v += clamp(speed / 2400, 0, 0.5) * near * 0.16;
  const side = smoothstep(0.25, 0.75, x);
  const low = 0.45 + 0.55 * smoothstep(-0.1, 0.8, y);
  return { left: near * (1 - side) * low * 0.62, right: 0.16 + near * side * low * 0.5 };
}
export function gust(d: Desk, k: number): void {
  d.lift.v += 0.55 * k;
  d.right.v += 1.5 * k;
  d.left.v += 0.7 * k;
  d.swing.v += 0.16 * k;
}

/** One step. `scriptOf` gives a note's writing, `onFresh` is told when a new note is due. True while anything moves. */
export function stepDesk(d: Desk, dt: number, want: { left: number; right: number }, script: Script, onFresh: () => Script): boolean {
  let now = script;
  const act = d.acts[0];
  let writing = false;
  if (act) d.t += dt;
  const next = () => {
    d.acts.shift();
    d.t = 0;
  };
  if (act?.kind === "wait" && d.t >= act.s) next();
  else if (act?.kind === "fresh") {
    if (d.t >= AWAY && d.t - dt < AWAY) {
      now = onFresh();
      d.written = 0;
      d.done = 0;
      d.height = 1.1;
    }
    // The pen is out of the way: down like a hand slapping it on; then it shakes.
    const k = clamp((d.t - AWAY) / 0.34, 0, 1);
    const before = d.height;
    d.height = d.t < AWAY ? 0 : (1 - k * k) * 1.1;
    if (before > 0 && k >= 1) {
      gust(d, 1.3);
      d.height = 0;
    }
    if (d.t > AWAY + 0.62) {
      next();
      writeUpTo(d, 3, 1.5);
    }
  } else if (act?.kind === "write") {
    const part = now.parts[act.part];
    writing = true;
    // Quick, with a small breath into and out of each line.
    const share = clamp((d.written - part.from) / Math.max(1e-6, part.to - part.from), 0, 1);
    const start = part.from;
    if (d.written < start) d.written = start;
    const target = penAt(now, start);
    const off = Math.hypot(d.tip.u - target.u, d.tip.v - target.v);
    if (share === 0 && off > 0.012 && d.t < 0.6) {
      const k = 1 - Math.exp(-dt * 13);
      d.tip.u += (target.u - d.tip.u) * k;
      d.tip.v += (target.v - d.tip.v) * k;
      d.tip.up += (Math.min(0.12, off * 0.5) - d.tip.up) * k;
    } else {
      d.written = Math.min(part.to, d.written + dt * 0.112 * act.speed * (0.55 + 0.75 * Math.sin(Math.PI * clamp(share, 0.08, 0.92))));
      const p = penAt(now, d.written);
      d.tip = { u: p.u, v: p.v, up: p.up * 0.035 };
    }
    if (d.written >= part.to) {
      d.done = act.part + 1;
      next();
    }
  }
  if (act?.kind === "fresh") {
    const k = 1 - Math.exp(-dt * 12);
    d.tip.u += (1.12 - d.tip.u) * k;
    d.tip.v += (0.34 - d.tip.v) * k;
    d.tip.up += ((d.t < AWAY + 0.3 ? 1.25 : 0.2) - d.tip.up) * k;
  } else if (!writing) {
    // Resting: just off the paper after the last word, out of the way of the words.
    const at = d.done > 0 ? penAt(now, now.parts[d.done - 1].to) : { u: 0.2, v: 0.2 };
    const k = 1 - Math.exp(-dt * 7);
    d.tip.u += (Math.min(0.94, at.u + 0.03) - d.tip.u) * k;
    d.tip.v += (Math.min(0.92, at.v + 0.09) - d.tip.v) * k;
    d.tip.up += (0.05 - d.tip.up) * k;
  }
  stepSpring(d.handU, d.tip.u, dt, 2.1, 0.8);
  stepSpring(d.handV, d.tip.v, dt, 2.1, 0.8);
  stepSpring(d.lift, 0.1, dt, 2.3, 0.22);
  stepSpring(d.left, want.left, dt, 2.7, 0.34);
  stepSpring(d.right, want.right, dt, 2.5, 0.34);
  stepSpring(d.swing, 0, dt, 1.5, 0.26);
  d.ripple += dt * (2 + Math.min(6, Math.abs(d.lift.v) * 30));
  const still =
    d.acts.length === 0 &&
    springAtRest(d.lift, 0.1, 0.002) &&
    springAtRest(d.left, want.left, 0.003) &&
    springAtRest(d.right, want.right, 0.003) &&
    springAtRest(d.swing, 0, 0.0008) &&
    springAtRest(d.handU, d.tip.u, 0.003) &&
    springAtRest(d.handV, d.tip.v, 0.003) &&
    Math.abs(d.tip.up - 0.05) < 0.002;
  return !still;
}

/** Tip and tail of the pen in the scene (y up, z out of the paper). */
export function penPose(d: Desk, sheetLift: (u: number, v: number) => number): { tip: [number, number, number]; tail: [number, number, number] } {
  const z = sheetLift(d.tip.u, d.tip.v) + d.tip.up;
  const tip: [number, number, number] = [d.tip.u, -d.tip.v, z];
  // The barrel points up and toward us; the hand travels less than the point, so its far end stays off the faces.
  const to: [number, number, number] = [0.66 + d.handU.x * 0.56 - tip[0], -(d.handV.x - 0.74) - tip[1], 1.16];
  const l = Math.hypot(...to);
  return { tip, tail: [tip[0] + (to[0] / l) * PEN_LENGTH, tip[1] + (to[1] / l) * PEN_LENGTH, tip[2] + (to[2] / l) * PEN_LENGTH] };
}
