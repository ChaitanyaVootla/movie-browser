/** Looking down at the bench and into the box: one camera for the drawing and the pointer. Pure. */
import type { Point } from "../kit";
import type { V3 } from "./solid";

/** How steeply it looks down, and from how far (in cells of the box): near enough for the lid to grow small. */
export const PITCH = 0.62;
export const FAR = 13;
export const SIN = Math.sin(PITCH);
export const COS = Math.cos(PITCH);
const [NEAR_W, FAR_W] = [0.25, 2.6];
export const EYE: V3 = [0, FAR * SIN, FAR * COS];

export interface View {
  /** Where the spot of the bench under the middle of the box is on the canvas (px), and px per cell there. */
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

/** The spot at height `y` that is seen at a point of the canvas. */
export function onLevel(v: View, px: number, py: number, y: number): { x: number; z: number } {
  const up = (v.cy - py) / v.scale;
  const z = (y * COS * FAR - up * (FAR - y * SIN)) / (SIN * FAR - up * COS);
  const k = (v.scale * FAR) / (FAR - (y * SIN + z * COS));
  return { x: (px - v.cx) / k, z };
}

/** The spot seen at a point of the canvas, `near` cells in front of the middle, towards the eye. */
export function before(v: View, px: number, py: number, near: number): V3 {
  const k = (v.scale * FAR) / (FAR - near);
  const [x, up] = [(px - v.cx) / k, (v.cy - py) / k];
  return [x, up * COS + near * SIN, near * COS - up * SIN];
}
/** How far in front of the middle a place is. */
export const nearness = (p: V3): number => p[1] * SIN + p[2] * COS;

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
