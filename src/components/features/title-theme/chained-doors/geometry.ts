/** Where the chain runs for given door angles. Pure; the shader draws exactly this. */
import { HANDLE, HANDLE_Y, HINGE, LEAF, REACH } from "./doors.glsl";

export type Vec3 = [number, number, number];
/** The chain's two strands between the handles, door units. */
export const STRANDS = [0.532, 0.67] as const;

/** Where a point of a leaf is: `d` from the hinge, `n` off its face. `side` -1 = the left door. */
export const onLeaf = (side: -1 | 1, angle: number, d: number, n: number, y = HANDLE_Y): Vec3 => [side * (HINGE - d * Math.cos(angle) + n * Math.sin(angle)), y, d * Math.sin(angle) + n * Math.cos(angle)];

export interface ChainPose {
  a: Vec3;
  b: Vec3;
  /** Sag of the short strand and the long one, and how far both bow out over the doors' edges. */
  sag: Vec3;
  /** 1 = the short strand is straight: the doors go no further. */
  taut: number;
}
export function chainPose(left: number, right: number): ChainPose {
  const a = onLeaf(-1, left, HANDLE, REACH);
  const b = onLeaf(1, right, HANDLE, REACH);
  const span = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  // A shallow arc: length ~ span + 8/3 sag^2 / span.
  const sag = STRANDS.map((l) => Math.sqrt(Math.max(0, (3 / 8) * span * (l - span))));
  const edge = Math.max(onLeaf(-1, left, LEAF, 0.026)[2], onLeaf(1, right, LEAF, 0.026)[2]) + 0.03;
  return { a, b, sag: [sag[0], sag[1], Math.max(0.01, (edge - Math.min(a[2], b[2])) / 0.75)], taut: span / STRANDS[0] };
}
/** The angle (of both doors) at which the short strand is straight. */
export const LIMIT = (() => {
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (chainPose(mid, mid).taut < 1) lo = mid;
    else hi = mid;
  }
  return lo;
})();

/** The shader's uniforms for two door angles. */
export function doorUniforms(left: number, right: number): Record<string, readonly number[]> {
  const c = chainPose(left, right);
  return { uOpen: [left, right], uA: c.a, uB: c.b, uSag: c.sag };
}
