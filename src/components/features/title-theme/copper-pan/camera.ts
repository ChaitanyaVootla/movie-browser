/** Looking down at the worktop: one camera for the wood, the pan and the pointer. Pure. */
import type { Point } from "../kit";

/** How steeply it looks down, and from how far (pan radii): near enough for the far edge to grow small. */
export const PITCH = 0.5;
export const FAR = 8.5;
export const SIN = Math.sin(PITCH);
export const COS = Math.cos(PITCH);
const [NEAR_W, FAR_W] = [0.3, 2.6];

export interface View {
  /** Where the spot of the worktop under the pan's middle is on the canvas (px), and px per pan radius there. */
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
  // up = (y cos - z sin) f / (f - y sin - z cos), solved for z.
  const up = (v.cy - py) / v.scale;
  const z = (y * COS * FAR - up * (FAR - y * SIN)) / (SIN * FAR - up * COS);
  const k = (v.scale * FAR) / (FAR - (y * SIN + z * COS));
  return { x: (px - v.cx) / k, z };
}

/** Column-major, for the vertex shaders. */
export function matrix(v: View): Float32Array {
  const [sx, sy] = [(2 * v.scale) / v.width, (2 * v.scale) / v.height];
  const [ox, oy] = [(2 * v.cx) / v.width - 1, 1 - (2 * v.cy) / v.height];
  const [a, b] = [(FAR_W + NEAR_W) / (FAR_W - NEAR_W), (-2 * FAR_W * NEAR_W) / (FAR_W - NEAR_W)];
  // w = 1 - (y sin + z cos) / far
  const [wy, wz] = [-SIN / FAR, -COS / FAR];
  return Float32Array.of(
    sx, 0, 0, 0,
    ox * wy, sy * COS + oy * wy, a * wy, wy,
    ox * wz, -sy * SIN + oy * wz, a * wz, wz,
    ox, oy, a + b, 1,
  );
}

export const EYE: readonly [number, number, number] = [0, FAR * SIN, FAR * COS];
