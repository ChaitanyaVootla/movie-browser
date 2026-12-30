/** Where the parts of the case are: turns the few numbers the play moves into matrices, and answers "where is the rim now?". Pure. */
import { HINGE, PART, PARTS } from "./case-shape";
import { add, apply, mul, rotX, rotY, rotZ, sub, times, type M3, type V3 } from "./vec";

export interface CasePose {
  /** Off its place: px right, up, towards us. */
  hop: V3;
  yaw: number;
  /** Rocking: towards us or away (x axis), and to a side (z axis). */
  nod: number;
  rock: number;
  /** Lid, 0 = shut (radians). */
  lid: number;
  /** Hasps left and right, 0 = pressed shut, 2.5 = thrown open. */
  hasps: [number, number];
  /** The handle hanging in its rings. */
  handle: number;
}
export interface CaseFrame {
  rows: Float32Array;
  turn: M3;
  /** The box's origin in the world, and px per unit. */
  at: V3;
  unit: number;
  lid: { turn: M3; at: V3 };
}
/** It stands at an angle to us, its latches a little towards the title. */
export const CASE_YAW = -0.36;
export const createCasePose = (): CasePose => ({ hop: [0, 0, 0], yaw: CASE_YAW, nod: 0, rock: 0, lid: 0, hasps: [0, 0], handle: 0 });

export function solveCase(p: CasePose, foot: V3, unit: number): CaseFrame {
  const turn = times(rotY(p.yaw), times(rotZ(p.rock), rotX(p.nod)));
  const at = add(foot, p.hop);
  const rows = new Float32Array(PARTS * 12);
  const set = (part: number, m: M3, o: V3) => {
    for (let r = 0; r < 3; r++) rows.set([m[r] * unit, m[r + 3] * unit, m[r + 6] * unit, o[r]], part * 12 + r * 4);
  };
  /** A part that turns about the x axis through `h`, inside a parent (turn, at). */
  const hinged = (m: M3, o: V3, h: V3, a: number): { turn: M3; at: V3 } => {
    const t = times(m, rotX(a));
    return { turn: t, at: add(o, mul(sub(apply(m, h), apply(t, h)), unit)) };
  };
  set(PART.box, turn, at);
  const lid = hinged(turn, at, HINGE.lid, -p.lid);
  set(PART.lid, lid.turn, lid.at);
  for (const [i, part] of [PART.haspLeft, PART.haspRight].entries()) {
    const h = hinged(lid.turn, lid.at, HINGE.hasp, -p.hasps[i]);
    set(part, h.turn, h.at);
  }
  const grip = hinged(turn, at, HINGE.handle, p.handle);
  set(PART.handle, grip.turn, grip.at);
  return { rows, turn, at, unit, lid };
}
/** A point of the box (in its units) in the world. */
export const onBox = (f: CaseFrame, p: V3): V3 => add(f.at, mul(apply(f.turn, p), f.unit));
/** A point of the lid (as it lies when shut) in the world. */
export const onLid = (f: CaseFrame, p: V3): V3 => add(f.lid.at, mul(apply(f.lid.turn, p), f.unit));
