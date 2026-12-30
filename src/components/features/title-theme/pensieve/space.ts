/** The space the basin and what is in it share. Units: the lip is about 1.16 from the middle; y = 0 is the lip's top. */
import { rotation } from "../kit";

export const PITCH = 0.4;
export const CAM = 6;
/** Both canvases: units wide and high, and the y (up) of their middle. */
export const VIEW = { w: 2.9, h: 2.36, y: 0.2 };
/** The basin itself on screen, units: from its lowest point to the far lip. */
export const BODY = { w: 2.38, top: 0.48, bottom: -0.86 };
/** The memory's surface: its height and radius; the hole in the lip we look through. */
export const POOL = { y: -0.1, r: 0.795, hole: 0.9 };

export const TURN = rotation(0, PITCH);

/** Where a screen point (units, y up, from the middle of the lip) meets the pool: x to the right, z to the viewer, 1 = its edge. */
export function onPool(sx: number, sy: number): { x: number; z: number } {
  const [c, s] = [Math.cos(PITCH), Math.sin(PITCH)];
  // Ray from the eye (0, 0, CAM) through (sx, sy, 0), turned into the basin's space.
  const o = { y: CAM * s, z: CAM * c };
  const d = { x: sx, y: sy * c - CAM * s, z: -sy * s - CAM * c };
  const t = (POOL.y - o.y) / d.y;
  return { x: (d.x * t) / POOL.r, z: (o.z + d.z * t) / POOL.r };
}
/** The pool's middle on screen, units. */
export const POOL_SCREEN_Y = (() => {
  const [c, s] = [Math.cos(PITCH), Math.sin(PITCH)];
  return (POOL.y * c * CAM) / (CAM - POOL.y * s);
})();
