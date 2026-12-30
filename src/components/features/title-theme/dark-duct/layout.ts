/** Where everything is, pure: the still's room, the frame between it and our side, the valve, the cables, the torch's resting place. */
import { clamp, type PictureView, type Point, type Rect } from "../kit";

/** The still (movie:348, the long corridor). Our ducts are fitted to its perspective, so another picture needs new numbers. */
export const PICTURE_NAME = "zUYFrUA9s9kmE8ngDm3NsVRXtn7";
export const PICTURE = { width: 2839, height: 1597 };
/** Its vanishing point, its lens (in picture widths) and the lamp under its ceiling, in shares of the picture. */
export const VANISH = { x: 0.889, y: 0.338 };
export const LENS = 0.646;
export const LAMP = { x: 0.8585, y: 0.134 };
/** The far valves on its floor. */
export const FAR_VALVE = { x: 0.688, y: 0.7 };
/** A joint of its floor pipes: lets off steam where our own valve is outside the window (tablets). */
const JOINT = { x: 0.535, y: 0.78 };

export interface Vec {
  x: number;
  y: number;
  z: number;
}
/** Our relief valve: where its body, its mouth and its wheel are in the room (ducts.glsl.ts has the same numbers). */
export const VALVE: Vec = { x: -0.79, y: -0.335, z: 0.735 };
export const MOUTH: Vec = { x: VALVE.x + 0.052, y: VALVE.y + 0.152, z: VALVE.z - 0.014 };
export const WHEEL: Vec = { x: VALVE.x + 0.6018 * 0.074, y: VALVE.y + 0.1204 * 0.074, z: VALVE.z - 0.7895 * 0.074 };
export const WHEEL_R = 0.052;
/** Depth at which cables and drops hang. */
export const NEAR = 0.5;

export interface Room {
  /** Vanishing point and focal length, css px on the layer. */
  vx: number;
  vy: number;
  f: number;
}
export const seen = (r: Room, p: Vec): Point => ({ x: r.vx + (r.f * p.x) / p.z, y: r.vy - (r.f * p.y) / p.z });
export const rayAt = (r: Room, x: number, y: number): Vec => ({ x: (x - r.vx) / r.f, y: (r.vy - y) / r.f, z: 1 });

/** Depth of the walls where one looks (the same eight sides as in the shader). */
export function hallDepth(d: Vec, farthest = 7): number {
  const sides: [number, number, number][] = [[-1, 0, 1], [1, 0, 0.17], [0, 1, 0.62], [0, -1, 1.45], [-0.7071, 0.7071, 0.85], [-0.7071, -0.7071, 1.27]];
  let z = farthest;
  for (const [nx, ny, far] of sides) {
    const k = d.x * nx + d.y * ny;
    if (k > 1e-4) z = Math.min(z, far / k);
  }
  return z;
}

/** The torch in the visitor's hand: from low on the right, a little ahead of where it points. */
export function torchFrom(target: Vec, room: Room, hero: { width: number; height: number }): Vec {
  const share = (target.x / target.z) * room.f + room.vx;
  const lean = Math.max(-1, Math.min(1, share / Math.max(1, hero.width) - 0.6));
  return { x: 0.02 + 0.2 * lean, y: -0.42, z: 0.09 };
}

/** Half angle of the beam as 1 - cos, so that its spot is about `radius` px on screen however far the wall is. */
export function beamWidth(from: Vec, to: Vec, f: number, radius: number): number {
  const reach = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  const half = Math.min(0.24, (radius * to.z) / f / Math.max(0.2, reach));
  return 1 - Math.cos(half);
}

export type CableKind = 0 | 1 | 2;
export interface CablePlan {
  kind: CableKind;
  from: Point;
  /** Null: it hangs down with a loose end. */
  to: Point | null;
  length: number;
  radius: number;
}

export interface Scene {
  view: PictureView;
  hero: { width: number; height: number; phone: boolean };
  room: Room;
  photo: Rect;
  /** Left and right edge of the frame on screen; where the still ends below and how long it fades. */
  ours: [number, number, number, number];
  logo: Rect | null;
  rows: Rect[];
  fade: [number, number, number, number];
  rest: Point;
  /** Radius of the torch's spot, css px. */
  spot: number;
  cables: CablePlan[];
  /** Null where it would stand behind the title's letters. */
  wheel: { at: Point; r: number } | null;
  vents: { at: Point; dir: Point; size: number }[];
  lamp: Point;
  breath: { x: number; y: number; rx: number; ry: number };
}

export interface Measured {
  view: PictureView;
  width: number;
  height: number;
  phone: boolean;
  logo: Rect | null;
  rows: readonly Rect[];
}

export function layScene(m: Measured): Scene {
  const { view, width, height, phone } = m;
  const photo: Rect = { left: view.x, top: view.y, width: PICTURE.width * view.scale, height: PICTURE.height * view.scale };
  const at = (p: { x: number; y: number }): Point => ({ x: photo.left + p.x * photo.width, y: photo.top + p.y * photo.height });
  const vanish = at(VANISH);
  const room: Room = { vx: vanish.x, vy: vanish.y, f: LENS * photo.width };
  const k = photo.width / 960;
  const [a, b] = [seen(room, { x: -1, y: 0, z: 0.8 }).x, seen(room, { x: -0.84, y: 0, z: 0.8 }).x];
  const foot = photo.top + photo.height;
  const below = foot < height - 24;
  const logo = m.logo;
  const right = logo ? logo.left + logo.width : width * 0.4;
  const top = logo ? logo.top : height * 0.5;
  const mouth = seen(room, MOUTH);
  const cut = mouth.x < 30;
  const wheel = seen(room, WHEEL);
  const wheelR = (room.f * WHEEL_R) / WHEEL.z;
  const far = at(FAR_VALVE);
  // Cables keep clear of the words: over the still between the frame and the first grille, and in the dark above the title.
  const r = (phone ? 3.1 : 5.4) * Math.max(0.85, Math.min(1.5, k));
  const x = (share: number) => photo.left + share * photo.width;
  const y = (share: number) => photo.top + share * photo.height;
  const cables: CablePlan[] = [
    { kind: 0, from: { x: x(0.215), y: y(-0.03) }, to: { x: x(0.535), y: y(-0.02) }, length: photo.width * 0.5, radius: r * 1.18 },
    { kind: 1, from: { x: x(0.415), y: y(-0.02) }, to: null, length: photo.height * 0.61, radius: r * 0.62 },
    { kind: 2, from: { x: x(0.27), y: y(-0.02) }, to: { x: x(0.475), y: y(-0.02) }, length: photo.width * 0.36, radius: r * 0.46 },
  ];
  const free = photo.left - 60;
  if (!phone && free > 260) {
    const [l, e] = [free * 0.3, Math.min(photo.left + 30, right)];
    const deep = Math.max(80, Math.min(top - 46, 210));
    cables.push({ kind: 0, from: { x: l, y: -14 }, to: { x: e, y: -14 }, length: Math.hypot(e - l, deep * 1.7), radius: r });
  }
  return {
    view, room, photo, logo,
    hero: { width, height, phone },
    ours: [a, b, below ? foot - 6 : height * 3, below ? Math.min(90, photo.height * 0.26) : 1],
    rows: m.rows.map((q) => ({ ...q })),
    fade: [height * (phone ? 0.86 : 0.83), height - 1, 0, phone ? 1 : 26],
    rest: phone ? { x: x(0.3), y: y(0.6) } : cut ? { x: Math.max(width * 0.28, x(0.5)), y: Math.min(top - 90, y(0.42)) } : { x: clamp(right - 90, width * 0.2, x(0.3)), y: Math.max(70, Math.min(top - 104, y(0.4))) },
    spot: phone ? 62 : Math.max(120, Math.min(210, 158 * k)),
    cables,
    wheel: logo && wheel.x - wheelR < right && wheel.x + wheelR > logo.left && wheel.y - wheelR < logo.top + logo.height && wheel.y + wheelR > logo.top ? null : { at: wheel, r: wheelR },
    vents: [
      cut ? { at: at(JOINT), dir: unit(-0.25, -0.97), size: Math.max(0.5, k * 0.8) } : { at: mouth, dir: unit(0.8, -0.6), size: Math.max(0.5, k) },
      { at: far, dir: unit(-0.35, -0.94), size: Math.max(0.35, k * 0.7) },
    ],
    lamp: at(LAMP),
    breath: phone ? { x: x(0.52), y: y(0.52), rx: photo.width * 0.3, ry: photo.height * 0.36 } : { x: x(0.44), y: Math.min(y(0.5), height * 0.5), rx: 235 * k, ry: 175 * k },
  };
}

const unit = (x: number, y: number): Point => {
  const l = Math.hypot(x, y) || 1;
  return { x: x / l, y: y / l };
};
