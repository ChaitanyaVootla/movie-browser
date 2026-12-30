/** From a boat's state to what the shader needs: which way it lies in the world and how far it is folded. Pure. */
import { afloat, draught, sag, type Boat } from "./boat";
import { BOAT, FLAT, foldingAt, KEEL, openingAt, type Folds, type Vec3 } from "./fold";
import { smoothstep } from "../kit";

type Mat3 = readonly number[];
const turnX = (a: number): Mat3 => [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)];
const turnY = (a: number): Mat3 => [Math.cos(a), 0, Math.sin(a), 0, 1, 0, -Math.sin(a), 0, Math.cos(a)];
const turnZ = (a: number): Mat3 => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1];
const times = (a: Mat3, b: Mat3): Mat3 => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6]));

/** The page on its way down, seconds: how far it still has to fall (1..0), its swing to the side (units) and its tilts. */
export const PAGE_FALL = 1.5;
export function pageFall(t: number): { up: number; side: number; tilt: number; bank: number } {
  const k = Math.min(1, t / PAGE_FALL);
  const calm = 1 - smoothstep(0.55, 1, k);
  const swing = Math.sin(t * 4.3 + 0.4);
  // It falls fast while it cuts through the air and hangs at each end of its swing.
  return { up: (1 - k) ** 1.6, side: 0.42 * swing * calm, tilt: (1.25 + 0.35 * Math.cos(t * 4.3)) * calm, bank: 0.42 * Math.cos(t * 4.3 + 0.4) * calm };
}

export interface Pose {
  folds: Folds;
  /** Body to world, column by column. */
  turn: number[];
  at: Vec3;
  /** Sag, how flat it lies on the water, how far the brims stand off, whether it is a boat. */
  soft: [number, number, number, number];
  lift: [number, number];
}

export const FOLD_PACE = 1.15;

export function poseOf(b: Boat): Pose {
  let folds = BOAT;
  let [own, lie, x, h] = [turnY(0), 0, b.x, b.h];
  let [pitch, roll] = [b.pitch, b.roll];
  if (b.mode === "falling-page") {
    const f = pageFall(b.t);
    folds = FLAT;
    own = turnY(-Math.PI);
    x += f.side * b.unit;
    pitch = f.bank;
    roll = f.tilt;
  } else if (b.mode === "folding") {
    const f = foldingAt(b.t * FOLD_PACE);
    folds = f.folds;
    own = turnY(f.turn);
  } else if (b.mode === "opening" || b.mode === "page") {
    const f = b.mode === "page" ? openingAt(99) : openingAt(b.t);
    folds = f.folds;
    lie = f.lie;
    own = times(turnX((-lie * Math.PI) / 2), turnY((f.over * Math.PI) / 2));
  }
  const m = times(turnY(-b.yaw), times(turnZ(pitch * (1 - lie)), times(turnX(-roll * (1 - lie)), own)));
  // Held by the middle of its floor; an open page by its middle.
  const hold = KEEL * folds.half;
  h -= (afloat(b) ? draught(b) : 0) * (1 - lie);
  return {
    folds,
    turn: [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]],
    at: [x - m[1] * hold * b.unit, h - m[4] * hold * b.unit, b.d - m[7] * hold * b.unit],
    soft: [sag(b) * (1 - lie), lie, 0.03 + 0.05 * b.wet, folds.pull > 0.6 && lie < 0.05 ? 1 : 0],
    lift: [folds.corners, folds.brims],
  };
}
