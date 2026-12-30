/** How the stage is seen: the same sums as `VIEW` in view.glsl.ts. World: x right, y up (= -layer y), z towards us, in layer px. */
import type { V3 } from "./vec";

/** How far from above the case is seen, and what walks on the letters (radians). */
export const CASE_TILT = 0.4;
export const TITLE_TILT = 0.16;

/** A point turned about its foot, as the lens sees it. */
export function seen(p: V3, foot: V3, tilt: number): V3 {
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  const [y, z] = [p[1] - foot[1], p[2] - foot[2]];
  return [p[0], foot[1] + y * c - z * s - foot[2] * s, z * c + y * s + foot[2]];
}
/** Where it lands on the layer (px, y down). */
export function onLayer(p: V3, foot: V3, tilt: number, lens: V3): { x: number; y: number; scale: number } {
  const q = seen(p, foot, tilt);
  const k = lens[2] / (lens[2] - q[2]);
  return { x: lens[0] + (q[0] - lens[0]) * k, y: -(lens[1] + (q[1] - lens[1]) * k), scale: k };
}
