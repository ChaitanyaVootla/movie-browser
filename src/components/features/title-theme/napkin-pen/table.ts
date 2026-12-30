/**
 * The desk top and how we look at it. Table frame: x right, y up off the desk, z towards us, in units
 * of half the pen's length; the eye looks down at `PITCH`, 5 units away like the kit's shader camera. Pure.
 */
import { clamp, type Point } from "../kit";

export type V3 = [number, number, number];
export const PITCH = 0.86;
export const SIN = Math.sin(PITCH);
export const COS = Math.cos(PITCH);
const CAM = 5;
/** The napkin: its side, where its middle lies, and how it is turned. */
export const NAPKIN = { side: 1.74, x: -0.16, z: 0.02, turn: -0.09 };
/** Towards the light: high, from the left and behind. */
export const LIGHT: V3 = [-0.46, 0.8, -0.38];

export const toView = ([x, y, z]: V3): V3 => [x, COS * y - SIN * z, SIN * y + COS * z];
/** Screen px from the desk's middle (y down), `u` px a unit. */
export function onScreen(p: V3, u: number): Point {
  const [x, y, z] = toView(p);
  const f = (CAM / (CAM - z)) * u;
  return { x: x * f, y: -y * f };
}
/** Napkin share (0..1 across, 0..1 down) to the desk. */
export function onDesk(a: number, b: number): { x: number; z: number } {
  const [c, s] = [Math.cos(NAPKIN.turn), Math.sin(NAPKIN.turn)];
  const [p, q] = [(a - 0.5) * NAPKIN.side, (b - 0.5) * NAPKIN.side];
  return { x: NAPKIN.x + c * p - s * q, z: NAPKIN.z + s * p + c * q };
}
/** The CSS matrix that lays a `px` square canvas (top left at the layer's corner) on the napkin; `mid` = the desk's middle. */
export function napkinMatrix(mid: Point, u: number, px: number): string {
  const [c, s] = [Math.cos(NAPKIN.turn), Math.sin(NAPKIN.turn)];
  const k = NAPKIN.side / px;
  const o = onDesk(0, 0);
  const w = [(-COS * s * k) / CAM, (-COS * c * k) / CAM, 1 - (COS * o.z) / CAM];
  const x = [c * k, -s * k, o.x].map((v, i) => mid.x * w[i] + u * v);
  const y = [s * k, c * k, o.z].map((v, i) => mid.y * w[i] + u * SIN * v);
  const n = (v: number) => Number(v.toFixed(8));
  return `matrix3d(${n(x[0])},${n(y[0])},0,${n(w[0])},${n(x[1])},${n(y[1])},0,${n(w[1])},0,0,1,0,${n(x[2])},${n(y[2])},0,${n(w[2])})`;
}

/** Where the pen is: its middle, the way it points (tip to button, unit), and its turn about itself. */
export interface PenPose {
  mid: V3;
  axis: V3;
  spin: number;
}
export const PEN_RADIUS = 0.078;
const unit = ([x, y, z]: V3): V3 => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
/** At rest across the napkin's right side; `roll` = how far it has rolled, `drop` = the tip end. */
const LIE = 1.13;
export function lying(roll: number): PenPose {
  const axis: V3 = [Math.cos(LIE), 0, -Math.sin(LIE)];
  // Rolling is sideways to the pen, and it turns as it goes.
  return { mid: [0.52 + roll * Math.sin(LIE), PEN_RADIUS + 0.012, 0.03 + roll * Math.cos(LIE)], axis, spin: 0.5 - roll / PEN_RADIUS };
}
/** Writing at desk point (x, z), held like a right hand holds it; `lift` = off the paper. */
export function writing(x: number, z: number, lift: number, wag: number): PenPose {
  const axis = unit([0.5 + 0.1 * wag, 0.86, 0.3 - 0.08 * wag]);
  return { mid: [x + axis[0], lift + axis[1], z + axis[2]], axis, spin: 0.9 };
}
/** Between two poses, hopping `hop` high on the way. */
export function between(a: PenPose, b: PenPose, k: number, hop: number): PenPose {
  const e = clamp(k, 0, 1);
  const l = (p: number, q: number) => p + (q - p) * e;
  const h = hop * 4 * e * (1 - e);
  return {
    mid: [l(a.mid[0], b.mid[0]), l(a.mid[1], b.mid[1]) + h, l(a.mid[2], b.mid[2])],
    axis: unit([l(a.axis[0], b.axis[0]), l(a.axis[1], b.axis[1]), l(a.axis[2], b.axis[2])]),
    spin: l(a.spin, b.spin),
  };
}
/** The kit shader's uRot for a pen along its own y axis. */
export function penRotation(p: PenPose): number[] {
  const y = toView(p.axis);
  // Any steady "sideways": across the pen, level with the screen.
  const x0 = unit([y[1], -y[0], 0]);
  const z0: V3 = [x0[1] * y[2] - x0[2] * y[1], x0[2] * y[0] - x0[0] * y[2], x0[0] * y[1] - x0[1] * y[0]];
  const [c, s] = [Math.cos(p.spin), Math.sin(p.spin)];
  const x = x0.map((v, i) => c * v + s * z0[i]);
  const z = z0.map((v, i) => c * v - s * x0[i]);
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}
/** Where a point's shadow falls on the desk. */
export function shadowOf([x, y, z]: V3): V3 {
  const k = y / LIGHT[1];
  return [x - LIGHT[0] * k, 0, z - LIGHT[2] * k];
}
