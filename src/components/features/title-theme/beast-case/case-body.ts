/** The case as a thing with weight: a lid that falls, hasps that flip, a box that hops and rocks. Pure: no DOM, no GL. */
import { clamp, stepSpring, type Spring } from "../kit";
import { CASE_YAW, type CasePose } from "./case-pose";

export interface CaseBody {
  lid: number;
  lidV: number;
  /** Something beneath holds the lid up at least this far (radians). */
  push: number;
  /** The visitor's hand, or a great force: pulls the lid there; null = nobody. */
  pull: number | null;
  /** Hasps: 1 = thrown open. */
  open: [boolean, boolean];
  hasps: [Spring, Spring];
  up: number;
  upV: number;
  x: Spring;
  nod: Spring;
  rock: Spring;
  yaw: Spring;
  handle: Spring;
  /** What it does off the ground by itself (lifted by wings), px. */
  lift: number;
  /** Set in the step in which the lid came down: how hard. */
  clack: number;
}
export const HASP_OPEN = 2.45;
export const LID_MOST = 1.95;
const spring = (): Spring => ({ x: 0, v: 0 });
export const createCaseBody = (): CaseBody => ({
  lid: 0, lidV: 0, push: 0, pull: null, open: [false, false], hasps: [spring(), spring()], up: 0, upV: 0,
  x: spring(), nod: spring(), rock: spring(), yaw: spring(), handle: spring(), lift: 0, clack: 0,
});

/** A knock from inside: `side` -1..1 is where along the case, `s` how hard (1 = a good kick). */
export function knock(b: CaseBody, s: number, side: number): void {
  b.upV = Math.max(b.upV, 95 * s * (0.6 + 0.4 * Math.abs(side)));
  b.rock.v += side * 2.1 * s;
  b.nod.v += (side > 0 ? 0.7 : -0.8) * s;
  b.yaw.v += -side * 0.75 * s;
  b.x.v += side * 26 * s;
  b.handle.v += 9 * s;
}

/** How far the lid may rise with the hasps as they are. */
export const lidRoom = (b: CaseBody): number => (b.open[0] && b.open[1] ? LID_MOST : b.open[0] || b.open[1] ? 0.09 : 0);

export function stepCase(b: CaseBody, dt: number): void {
  b.clack = 0;
  const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const room = lidRoom(b);
    if (b.pull !== null) {
      const to = clamp(b.pull, 0, LID_MOST);
      b.lidV += ((to - b.lid) * 420 - b.lidV * 30) * h;
    } else {
      b.lidV -= 30 * Math.cos(b.lid * 0.82) * h;
      const need = Math.min(b.push, room);
      if (b.lid < need) b.lidV += ((need - b.lid) * 900 - b.lidV * 26) * h;
    }
    b.lid += b.lidV * h;
    if (b.lid > room) {
      b.lid = room;
      b.lidV = Math.min(0, b.lidV) - Math.max(0, b.lidV) * 0.2;
    }
    if (b.lid <= 0) {
      b.lid = 0;
      const hit = -b.lidV;
      if (hit > 0.7) {
        b.clack = Math.max(b.clack, hit);
        b.lidV = hit * 0.24;
        b.nod.v += Math.min(1.1, hit * 0.13);
        b.upV = Math.max(b.upV, Math.min(70, hit * 8));
        b.handle.v += Math.min(14, hit * 1.8);
        for (const k of [0, 1] as const) if (b.open[k]) b.hasps[k].v += hit * 1.4;
      } else b.lidV = 0;
    }
    if (b.up > 0 || b.upV > 0) {
      b.upV -= 1500 * h;
      b.up += b.upV * h;
      if (b.up <= 0) {
        b.up = 0;
        const hit = -b.upV;
        b.upV = hit > 60 ? hit * 0.26 : 0;
        if (hit > 40) b.handle.v -= hit * 0.03;
      }
    }
  }
  for (const k of [0, 1] as const) {
    const s = b.hasps[k];
    stepSpring(s, b.open[k] ? HASP_OPEN : 0, dt, b.open[k] ? 3.4 : 9, b.open[k] ? 0.2 : 0.9);
    // It slaps against the lid behind it and against the staple in front.
    if (s.x < 0) Object.assign(s, { x: 0, v: Math.abs(s.v) * 0.2 });
    if (s.x > 2.9) Object.assign(s, { x: 2.9, v: -Math.abs(s.v) * 0.3 });
  }
  stepSpring(b.x, 0, dt, 1.6, 0.8);
  stepSpring(b.nod, 0, dt, 6.5, 0.2);
  stepSpring(b.rock, 0, dt, 5.8, 0.18);
  stepSpring(b.yaw, 0, dt, 3.2, 0.45);
  stepSpring(b.handle, 0, dt, 3.1, 0.16);
}

export function caseStirs(b: CaseBody): boolean {
  const quiet = (s: Spring, to: number, e: number) => Math.abs(s.x - to) < e && Math.abs(s.v) < e * 12;
  return !(
    b.up <= 0 && b.pull === null && Math.abs(b.lidV) < 0.02 && quiet(b.x, 0, 0.15) && quiet(b.nod, 0, 0.002) && quiet(b.rock, 0, 0.002) && quiet(b.yaw, 0, 0.002) && quiet(b.handle, 0, 0.035) &&
    quiet(b.hasps[0], b.open[0] ? HASP_OPEN : 0, 0.02) && quiet(b.hasps[1], b.open[1] ? HASP_OPEN : 0, 0.02)
  );
}

export function poseCase(b: CaseBody, unit: number, out: CasePose): CasePose {
  const k = unit / 19.5;
  // It rocks on its edges: what goes down on one side comes up on the other.
  const edge = Math.abs(b.rock.x) * 5 * unit + Math.abs(b.nod.x) * 3.3 * unit;
  out.hop = [b.x.x * k, b.up * k + edge + b.lift, 0];
  out.yaw = CASE_YAW + b.yaw.x;
  out.nod = b.nod.x;
  out.rock = b.rock.x;
  out.lid = b.lid;
  out.hasps = [b.hasps[0].x, b.hasps[1].x];
  out.handle = clamp(b.handle.x, -0.25, 1.3);
  return out;
}
