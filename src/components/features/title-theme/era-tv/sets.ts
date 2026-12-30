/** The four sets: where each one's tube sits, how it is bowed, and how all of them are seen. Shader units, y up. */
import { rotation, type Point } from "../kit";

export interface Tube {
  /** Middle of the glass on the front, and how far forward it is. */
  x: number;
  y: number;
  z: number;
  /** Half width and height. */
  w: number;
  h: number;
  /** How much the sides bow out in the middle (old tubes were nearly round). */
  bow: number;
  /** Corner radius. */
  r: number;
}
export interface TvSet {
  name: "fifties" | "sixties" | "seventies" | "eighties";
  tube: Tube;
  /** Its picture has colour. */
  colour: boolean;
  /** What its light does to the room. */
  light: [number, number, number];
  /** Left, right, top, bottom of the whole thing, aerial left out. */
  body: { left: number; right: number; top: number; bottom: number };
}
export const SETS: readonly TvSet[] = [
  { name: "fifties", tube: { x: 0, y: 0.4, z: 0.285, w: 0.52, h: 0.39, bow: 0.17, r: 0.17 }, colour: false, light: [0.72, 0.86, 1], body: { left: -0.75, right: 0.75, top: 0.89, bottom: -0.95 } },
  { name: "sixties", tube: { x: -0.34, y: 0.1, z: 0.265, w: 0.51, h: 0.335, bow: 0.1, r: 0.11 }, colour: false, light: [0.86, 0.92, 1], body: { left: -1, right: 1, top: 0.52, bottom: -0.95 } },
  { name: "seventies", tube: { x: -0.14, y: 0.24, z: 0.33, w: 0.46, h: 0.355, bow: 0.06, r: 0.13 }, colour: true, light: [1, 0.72, 0.36], body: { left: -0.82, right: 0.82, top: 0.84, bottom: -0.95 } },
  { name: "eighties", tube: { x: -0.17, y: 0.34, z: 0.33, w: 0.59, h: 0.465, bow: 0.03, r: 0.06 }, colour: true, light: [0.62, 0.78, 1], body: { left: -0.88, right: 0.88, top: 0.95, bottom: -0.95 } },
];

/** One camera and one turn for every set, so they change in place. */
export const VIEW = { yaw: 0.4, pitch: 0.13, cam: 10, half: 1.28, midY: 0.175 };
export const ROT = rotation(VIEW.yaw, VIEW.pitch);
export const CAMERA = { uRot: ROT, uCam: VIEW.cam, uZoom: 1 / VIEW.half, uShift: [0, -VIEW.midY] };

/** A point of the set on its square picture: 0..1, y down. */
export function project(x: number, y: number, z: number): Point {
  // uRot turns world into object by columns, so its rows as stored turn object into world.
  const r = ROT;
  const wx = r[0] * x + r[1] * y + r[2] * z;
  const wy = r[3] * x + r[4] * y + r[5] * z;
  const wz = r[6] * x + r[7] * y + r[8] * z;
  const k = VIEW.cam / (VIEW.cam - wz);
  return { x: 0.5 + (wx * k) / (2 * VIEW.half), y: 0.5 - (wy * k - VIEW.midY) / (2 * VIEW.half) };
}

/** The back of `project` on the plane of the glass: tube coordinates, -1..1, y up. */
export function onTube(tube: Tube, px: number, py: number): Point {
  const o = project(tube.x, tube.y, tube.z);
  const ax = project(tube.x + tube.w, tube.y, tube.z);
  const ay = project(tube.x, tube.y + tube.h, tube.z);
  const [a, b, c, d] = [ax.x - o.x, ay.x - o.x, ax.y - o.y, ay.y - o.y];
  const det = a * d - b * c;
  const [dx, dy] = [px - o.x, py - o.y];
  return { x: (d * dx - b * dy) / det, y: (a * dy - c * dx) / det };
}

/** The edge of the glass as points on the square picture. */
export function tubeOutline(t: Tube, grow = 0, steps = 72): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    // Walk out along the ray to the edge.
    let [near, far] = [0, 1.6];
    for (let k = 0; k < 18; k++) {
      const m = (near + far) / 2;
      if (tubeSd(t, c * m * t.w, s * m * t.h) < grow) near = m;
      else far = m;
    }
    out.push(project(t.x + c * near * t.w, t.y + s * near * t.h, t.z));
  }
  return out;
}

/** Same formula as TUBE_GLSL. */
export function tubeSd(t: Tube, x: number, y: number): number {
  const [u, v] = [Math.min(1.3, (y / t.h) ** 2), Math.min(1.3, (x / t.w) ** 2)];
  const dx = Math.abs(x) - t.w * (1 - t.bow * u) + t.r;
  const dy = Math.abs(y) - t.h * (1 - t.bow * v) + t.r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - t.r;
}
export const TUBE_GLSL = `
float tubeSd(vec2 q,vec2 h,float bow,float r){vec2 u=q/h;vec2 k=h*(1.-bow*min(vec2(1.3),u.yx*u.yx));vec2 d=abs(q)-k+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
`;
