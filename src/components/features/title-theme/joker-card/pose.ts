/**
 * A card's pose in the hero: where it is and how it is turned, as a CSS
 * transform (compositor only) plus the light on each side. Pure.
 *
 * Space: CSS (x right, y down, z toward the viewer), the card's own frame with
 * its face toward the viewer and its long side vertical. The rotation is
 * `rotateX(cam) rotateY(yaw) rotateX(phi) rotateZ(twist)`: phi is the tumble
 * end over end (0 = face on, PI/2 = edge on, PI = back on), yaw turns the
 * tumble axis toward the way it slides, twist spins it in its own plane, and
 * cam tips the whole scene a little so a card lying flat still shows a sliver.
 */

export interface Pose {
  /** Centre, layer px. */
  x: number;
  y: number;
  /** Size multiplier (depth). */
  scale: number;
  cam: number;
  yaw: number;
  phi: number;
  twist: number;
}

/** Perspective distance, px. */
export const PERSPECTIVE = 1100;

export type Mat3 = [number, number, number, number, number, number, number, number, number];

function mul(a: Mat3, b: Mat3): Mat3 {
  const o: Mat3 = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
  return o;
}
const rx = (a: number): Mat3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [1, 0, 0, 0, c, -s, 0, s, c];
};
const ry = (a: number): Mat3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c, 0, s, 0, 1, 0, -s, 0, c];
};
const rz = (a: number): Mat3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c, -s, 0, s, c, 0, 0, 0, 1];
};

/** The rotation, in the same order as the CSS transform. */
export function rotation(p: Pose): Mat3 {
  return mul(mul(mul(rx(p.cam), ry(p.yaw)), rx(p.phi)), rz(p.twist));
}

/** A point of the card (px from its centre, its own frame) to layer px, with perspective. */
export function project(p: Pose, m: Mat3, lx: number, ly: number): { x: number; y: number } {
  const X = (m[0] * lx + m[1] * ly) * p.scale;
  const Y = (m[3] * lx + m[4] * ly) * p.scale;
  const Z = (m[6] * lx + m[7] * ly) * p.scale;
  const f = PERSPECTIVE / Math.max(80, PERSPECTIVE - Z);
  return { x: p.x + X * f, y: p.y + Y * f };
}

/** The lowest point of a card w x h (layer px), for touching the ground. */
export function lowestY(p: Pose, m: Mat3, w: number, h: number): number {
  let low = -Infinity;
  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    low = Math.max(low, project(p, m, (sx * w) / 2, (sy * h) / 2).y);
  }
  return low;
}

/** The street light: from above, left and in front (sodium amber in the still). */
const LIGHT = (() => {
  const v = [-0.45, -0.62, 0.64];
  const n = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / n, v[1] / n, v[2] / n];
})();
/** Half-vector between the light and the viewer, for the glint. */
const HALF = (() => {
  const v = [LIGHT[0], LIGHT[1], LIGHT[2] + 1];
  const n = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / n, v[1] / n, v[2] / n];
})();

export interface Light {
  /** 0..1 darkness laid over the side that shows. */
  shade: number;
  /** 0..1 warm glint when the card's surface catches the light. */
  glint: number;
  /** Which side faces the viewer. */
  face: boolean;
}

export function lightFor(m: Mat3): Light {
  // The face's normal is the card's +z.
  let nx = m[2];
  let ny = m[5];
  let nz = m[8];
  const face = nz >= 0;
  if (!face) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }
  const diffuse = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
  const spec = Math.max(0, nx * HALF[0] + ny * HALF[1] + nz * HALF[2]);
  // Seen nearly edge on, a side is dim (grazing), so the turn reads as light, not only as shape.
  const shade = Math.min(0.5, 0.34 - 0.34 * diffuse + 0.22 * (1 - nz));
  return { shade: Math.max(0.02, shade), glint: Math.pow(spec, 24) * 0.55, face };
}

/** The CSS transform of a card w x h whose transform-origin is its centre. */
export function cssTransform(p: Pose, w: number, h: number): string {
  const f = (n: number) => n.toFixed(4);
  return (
    `translate3d(${(p.x - w / 2).toFixed(2)}px, ${(p.y - h / 2).toFixed(2)}px, 0) ` +
    `perspective(${PERSPECTIVE}px) scale3d(${p.scale.toFixed(4)}, ${p.scale.toFixed(4)}, ${p.scale.toFixed(4)}) rotateX(${f(p.cam)}rad) rotateY(${f(p.yaw)}rad) ` +
    `rotateX(${f(p.phi)}rad) rotateZ(${f(p.twist)}rad)`
  );
}
