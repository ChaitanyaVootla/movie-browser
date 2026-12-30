/**
 * The eye that looks down on the field: a plain pinhole camera with a pitch, so rows close up and matches shorten the way
 * they do in a real photograph from above. Ground units: 1 = the length of a match. Screen in css px, y down.
 */
export interface Camera {
  /** Focal length (px), pitch (rad), height over the ground (match lengths), and where the axis meets the screen. */
  f: number;
  pitch: number;
  high: number;
  cx: number;
  cy: number;
}
export interface Spot {
  /** Foot on the screen, px per match length there, and how tall an upright match of length 1 looks (px). */
  x: number;
  y: number;
  s: number;
  up: number;
}

/** The camera for which a match standing at screen height `y0` is `s0` px per length. */
export function aimCamera(f: number, pitch: number, cx: number, cy: number, y0: number, s0: number): Camera {
  const a = Math.atan((y0 - cy) / f);
  return { f, pitch, cx, cy, high: ((f / s0) * Math.sin(pitch + a)) / Math.cos(a) };
}

/** Screen height of a point `h` over the ground at distance `z`. */
function rowOf(c: Camera, z: number, h: number): number {
  const drop = c.high - h;
  return c.cy + (c.f * (drop * Math.cos(c.pitch) - z * Math.sin(c.pitch))) / (z * Math.cos(c.pitch) + drop * Math.sin(c.pitch));
}

export function project(c: Camera, x: number, z: number): Spot {
  const s = c.f / (z * Math.cos(c.pitch) + c.high * Math.sin(c.pitch));
  const y = rowOf(c, z, 0);
  return { x: c.cx + x * s, y, s, up: y - rowOf(c, z, 1) };
}

/** The ground distance seen at screen height `y` (only below the horizon). */
export function distanceAt(c: Camera, y: number): number {
  return c.high / Math.tan(Math.max(0.03, c.pitch + Math.atan((y - c.cy) / c.f)));
}
