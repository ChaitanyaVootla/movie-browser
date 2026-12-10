/**
 * The shield as a rigid disc on a ledge, and what the viewer sees of it. Pure.
 *
 * World: x right, y up, z toward the viewer. The disc touches the ledge at one
 * point of its rim. Its pose is three angles:
 *   alpha  the angle between the disc and the ledge (PI/2 = standing on its edge, 0 = lying flat, face up);
 *   phi    where its face points round the vertical (0 = at the viewer);
 *   rho    its turn about its own axis (where the star's top is, measured from the rim's highest point).
 * The camera looks a little down on the ledge (ELEVATION), without perspective.
 */

export interface Pose {
  alpha: number;
  phi: number;
  rho: number;
}

/** How far the camera looks down on the ledge, radians. */
export const ELEVATION = (13 * Math.PI) / 180;

export interface View {
  /** Sprite transform (canvas a, b, c, d): sprite x -> (a, b), sprite y (down) -> (c, d), per unit radius. */
  a: number;
  b: number;
  c: number;
  d: number;
  /** The face's normal on screen (x right, y down) and toward the viewer (nz > 0 = the front shows). */
  nx: number;
  ny: number;
  nz: number;
  /** The disc's centre relative to its contact point, in radii (y down). */
  cx: number;
  cy: number;
}

/** What the viewer sees of a unit disc in this pose. */
export function viewOf(pose: Pose, elevation = ELEVATION): View {
  const sa = Math.sin(pose.alpha);
  const ca = Math.cos(pose.alpha);
  const sp = Math.sin(pose.phi);
  const cp = Math.cos(pose.phi);
  // Normal, the in-plane direction to the rim's highest point (w), and the level in-plane direction (s = w x n).
  const n: V3 = [sa * sp, ca, sa * cp];
  const w: V3 = [-ca * sp, sa, -ca * cp];
  const s: V3 = [w[1] * n[2] - w[2] * n[1], w[2] * n[0] - w[0] * n[2], w[0] * n[1] - w[1] * n[0]];
  // The paint's axes: turned by rho about the normal.
  const cr = Math.cos(pose.rho);
  const sr = Math.sin(pose.rho);
  const right: V3 = [s[0] * cr + w[0] * sr, s[1] * cr + w[1] * sr, s[2] * cr + w[2] * sr];
  const up: V3 = [w[0] * cr - s[0] * sr, w[1] * cr - s[1] * sr, w[2] * cr - s[2] * sr];
  const cam = (v: V3): V3 => {
    const ce = Math.cos(elevation);
    const se = Math.sin(elevation);
    // Looking down by `elevation`: world up tips toward the viewer.
    return [v[0], v[1] * ce - v[2] * se, v[1] * se + v[2] * ce];
  };
  const R = cam(right);
  const U = cam(up);
  const N = cam(n);
  const W = cam(w);
  return { a: R[0], b: -R[1], c: -U[0], d: U[1], nx: N[0], ny: -N[1], nz: N[2], cx: W[0], cy: -W[1] };
}

type V3 = [number, number, number];

/** The pose it rests in, leaning back. */
export const LEAN = (71 * Math.PI) / 180;
