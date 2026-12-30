/** A low camera just over the table's edge: one view for the case, the table, the room and the pointer. Lengths in case widths. Pure. */
import type { Point } from "../kit";

export type V3 = readonly [number, number, number];

const PITCH = 0.15;
export const FAR = 4.4;
export const SIN = Math.sin(PITCH);
export const COS = Math.cos(PITCH);
const [NEAR_W, FAR_W] = [0.45, 2.4];
export const EYE: V3 = [0, FAR * SIN, FAR * COS];

export interface View {
  /** The spot of the table under the case's middle (css px), and px per case width there. */
  cx: number;
  cy: number;
  scale: number;
  width: number;
  height: number;
}

export function project(v: View, x: number, y: number, z: number): Point & { k: number } {
  const k = (v.scale * FAR) / (FAR - (y * SIN + z * COS));
  return { x: v.cx + x * k, y: v.cy - (y * COS - z * SIN) * k, k };
}

/** Column-major, for the vertex shaders. */
export function matrix(v: View): Float32Array {
  const [sx, sy] = [(2 * v.scale) / v.width, (2 * v.scale) / v.height];
  const [ox, oy] = [(2 * v.cx) / v.width - 1, 1 - (2 * v.cy) / v.height];
  const [a, b] = [(FAR_W + NEAR_W) / (FAR_W - NEAR_W), (-2 * FAR_W * NEAR_W) / (FAR_W - NEAR_W)];
  const [wy, wz] = [-SIN / FAR, -COS / FAR];
  return Float32Array.of(
    sx, 0, 0, 0,
    ox * wy, sy * COS + oy * wy, a * wy, wy,
    ox * wz, -sy * SIN + oy * wz, a * wz, wz,
    ox, oy, a + b, 1,
  );
}

/** Where the sight line through a point of the canvas meets the upright plane z = `z`. */
export function onUpright(v: View, px: number, py: number, z: number): { x: number; y: number } {
  const [a, b] = [(px - v.cx) / v.scale, (v.cy - py) / v.scale];
  const d: V3 = [a, b * COS - EYE[1], -b * SIN - EYE[2]];
  const t = (z - EYE[2]) / d[2];
  return { x: d[0] * t, y: EYE[1] + d[1] * t };
}
