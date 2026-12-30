/**
 * Pure: where the coast lies on this page. All lengths are in UNITS: one unit is a pixel of the logo at 500 px
 * wide, so the columns keep their proportion to the letters at every width. The letters stand on the plane z = 0
 * at height 0; z grows towards the viewer, x is measured from the camera's axis, uprights stay upright.
 */
import { clamp, lerp, smoothstep, type Rect } from "../kit";

export const PICTURE_NAME = "4HrSeIXC0Ratx0vhyz2rxIMd65T";
export const PICTURE = { width: 1280, height: 720 } as const;
/** In shares of the still: the head of the hammer, where its light comes from. */
export const LAMP = { x: 0.6, y: 0.55 } as const;
/** How high stone may stand in front of him, by shares of the still: right across, then down. Left of it is only night. */
const CLEAR: readonly (readonly [number, number])[] = [[0.5, 0], [0.535, 0.4], [0.56, 0.74], [0.6, 0.8], [0.7, 0.79], [0.78, 0.8], [0.9, 0.84], [1, 0.86]];
/** The deepest any column ever sinks. */
export const ABYSS = 640;

export interface Camera {
  cx: number;
  horizon: number;
  height: number;
  focal: number;
}
export type Kind = "wide" | "upright" | "phone";
export interface Shore {
  kind: Kind;
  /** CSS pixels per unit. */
  unit: number;
  /** The hero, in units. */
  width: number;
  height: number;
  /** What the canvas covers. */
  area: Rect;
  cam: Camera;
  /** Width of a column. */
  size: number;
  far: number;
  near: number;
  logo: Rect;
  /** The line the letters stand on. */
  foot: number;
  /** Rows of text below the title. */
  rows: Rect[];
  photo: Rect;
  /** Where the high group stands right of the title: middle, half width, height. */
  crag: { x: number; half: number; high: number };
}

/** A point on the screen; `w` is its scale, 1 on the letters' plane. */
export function project(c: Camera, x: number, h: number, z: number): { x: number; y: number; w: number } {
  const w = c.focal / Math.max(40, c.focal - z);
  return { x: c.cx + x * w, y: c.horizon + (c.height - h) * w, w };
}
/** The spot at height `h` under a point of the screen; null over the horizon of that height. */
export function spotAt(c: Camera, x: number, y: number, h: number): { x: number; z: number } | null {
  const w = (y - c.horizon) / (c.height - h);
  if (!(w > 0.2) || c.height - h < 8) return null;
  return { x: (x - c.cx) / w, z: c.focal * (1 - 1 / w) };
}

/** Highest screen y that stone may reach at `sx`, so that he stays clear; -Infinity where there is nobody. */
export function clearLine(photo: Rect, sx: number): number {
  const u = (sx - photo.left) / photo.width;
  if (u < CLEAR[0][0]) return -Infinity;
  for (let i = 1; i < CLEAR.length; i++) {
    const [u1, v1] = CLEAR[i];
    const [u0, v0] = CLEAR[i - 1];
    if (u <= u1) return photo.top + photo.height * lerp(v0, v1, (u - u0) / (u1 - u0));
  }
  return photo.top + photo.height * CLEAR[CLEAR.length - 1][1];
}

export interface Measured {
  width: number;
  height: number;
  phone: boolean;
  photo: Rect;
  logo: Rect;
  rows: readonly Rect[];
}
const scaled = (r: Rect, k: number): Rect => ({ left: r.left / k, top: r.top / k, width: r.width / k, height: r.height / k });

/** `sole` is the share of the logo's height where its lowest letters end. */
export function shoreOf(m: Measured, sole: number, size: number): Shore {
  const unit = m.logo.width / 500;
  const [width, height] = [m.width / unit, m.height / unit];
  const [logo, photo] = [scaled(m.logo, unit), scaled(m.photo, unit)];
  const kind: Kind = m.phone ? "phone" : photo.top + photo.height < height - 20 ? "upright" : "wide";
  const foot = logo.top + logo.height * sole;
  const focal = 880;
  const cam: Camera = { cx: kind === "phone" ? width / 2 : clamp(width * 0.5, logo.left + logo.width * 0.6, 780), horizon: foot - 262, height: 262, focal };
  // Free width right of the title: up to where he would be covered by stone as high as the letters' feet.
  const end = logo.left + logo.width;
  let free = width;
  for (let x = end; x < width; x += 8) {
    if (clearLine(photo, x) > foot - 90) {
      free = x;
      break;
    }
  }
  const room = free - end;
  const crag =
    kind === "phone"
      ? { x: 0, half: 0, high: 0 }
      : { x: end + room * 0.52 - cam.cx, half: Math.max(60, Math.min(room * 0.5, 300)), high: clamp(room * 0.42, 30, 186) };
  const top = Math.max(0, foot - 330);
  return {
    kind, unit, width, height, cam, logo, foot, photo, crag,
    rows: m.rows.map((r) => scaled(r, unit)),
    area: { left: 0, top, width, height: height - top },
    size: (kind === "phone" ? 60 : 45) * size,
    far: -400,
    near: focal * (1 - (cam.height + 90) / Math.max(300, height + 30 - cam.horizon)),
  };
}

/** The x range the camera sees at depth `z`, with a column to spare. */
export function across(s: Shore, z: number): [number, number] {
  const w = s.cam.focal / (s.cam.focal - z);
  return [(-s.cam.cx) / w - s.size * 1.2, (s.width - s.cam.cx) / w + s.size * 1.2];
}

/** Under the letters: these columns stand exactly level and hardly move. */
export const carries = (s: Shore, x: number, z: number): boolean =>
  Math.abs(z) < s.size * 0.8 && x > s.logo.left - s.cam.cx - s.size * 0.6 && x < s.logo.left + s.logo.width - s.cam.cx + s.size * 0.6;

/** The highest a column at (x, z) may stand without covering him. */
function roof(s: Shore, x: number, z: number, r: number): number {
  const p = project(s.cam, x, 0, z);
  const line = clearLine(s.photo, p.x);
  return line === -Infinity ? 1e4 : s.cam.height - (line + (r - 0.3) * 16 - s.cam.horizon) / p.w;
}

/** How far a column standing at `h` may still rise before it covers him. */
export const roomOver = (s: Shore, x: number, z: number, h: number): number => Math.max(0, roof(s, x, z, 0.5) - h);

const stepped = (h: number, r: number, step: number): number => Math.round(h / step + (r - 0.5) * 0.9) * step;

/** How high the column at (x, z) stands at rest; `r` and `q` are its own dice, 0..1. */
export function restAt(s: Shore, x: number, z: number, r: number, q: number): number {
  if (carries(s, x, z)) return 0;
  const [l0, l1] = [s.logo.left - s.cam.cx, s.logo.left + s.logo.width - s.cam.cx];
  const aside = Math.max(l0 - x, x - l1, 0);
  let h = (q - 0.5) * 15;
  if (z < 0) {
    // Behind the letters a low floor, so that they stay easy to read; at its ends it climbs.
    const climb = s.kind === "phone" ? smoothstep(-20, 150, aside) * 150 * smoothstep(0, -150, z) : x < l0 ? smoothstep(-10, 120, aside) * 62 * smoothstep(0, -120, z) : 0;
    h += climb - smoothstep(-210, -400, z) * 60;
  } else {
    // Towards the viewer it goes down in steps.
    h -= 8 + Math.max(0, z - s.size * 0.5) * 0.36 + q * 14;
  }
  const c = s.crag;
  let step = 9;
  if (c.high) {
    // A broken cliff of long columns, with the fallen ones like stairs before it.
    const t = (x - c.x) / c.half;
    const d = Math.hypot(t < 0 ? t / 1.6 : t, (z + 122 - 26 * Math.sin(x * 0.019)) / 150) + (q - 0.5) * 0.34 + Math.sin(x * 0.031 + z * 0.017) * 0.12;
    const wall = 1 - smoothstep(0.62, 0.8, d);
    // Highest where the light comes from; towards the title it comes down in great steps.
    const side = lerp(0.08, 1, smoothstep(-1.45, 0.1, t + (q - 0.5) * 0.4)) * lerp(1, 0.5, smoothstep(0.15, 0.8, t));
    h += c.high * (0.8 * wall * side * (0.76 + 0.44 * r) + 0.34 * (1 - smoothstep(0.1, 1.5, d)));
    step = lerp(9, 21, wall);
  }
  h = stepped(h, r, step) + (q - 0.5) * 5;
  // In front of the title nothing may stand up to it.
  if (z > 0 && aside < s.size) h = Math.min(h, -7 - z * 0.05);
  return Math.min(h, roof(s, x, z, r));
}

/** The great staircase: highest behind the title, going down to both sides. */
export function stairAt(s: Shore, x: number, z: number, r: number): number {
  if (carries(s, x, z)) return 0;
  const middle = s.logo.left + s.logo.width / 2 - s.cam.cx;
  const wide = s.kind === "phone" ? 300 : 470;
  const d = Math.abs(x - middle) / wide;
  const high = Math.min(214, s.foot - 26);
  let h: number;
  if (z < 0) h = high * Math.max(-0.9, 1 - d * 1.15) * smoothstep(-6, -120, z) - Math.max(0, -z - 170) * 0.5;
  else h = -10 - z * 0.42 - d * 60;
  h = Math.round(h / 21 + (r - 0.5) * 0.35) * 21;
  if (z > 0 && x > s.logo.left - s.cam.cx - s.size && x < s.logo.left + s.logo.width - s.cam.cx + s.size) h = Math.min(h, -7 - z * 0.05);
  return Math.min(h, roof(s, x, z, r));
}

/** How much of the stone's light is left behind the words: 1 = all. */
export function lightAt(s: Shore, x: number, y: number): number {
  let left = 1;
  for (const r of s.rows) {
    const dx = Math.max(r.left - x, x - r.left - r.width, 0);
    const dy = Math.max(r.top - y, y - r.top - r.height, 0) * 1.5;
    left = Math.min(left, smoothstep(6, s.kind === "phone" ? 66 : 104, Math.hypot(dx, dy)));
  }
  return lerp(0.1, 1, left);
}

/** How far (x, y) lies under the line that keeps him clear; negative over it. */
function under(photo: Rect, x: number, y: number): number {
  let least = Infinity;
  const at = (i: number): [number, number] => [photo.left + CLEAR[i][0] * photo.width, photo.top + CLEAR[i][1] * photo.height];
  for (let i = 1; i < CLEAR.length; i++) {
    const [[ax, ay], [bx, by]] = [at(i - 1), at(i)];
    const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1);
    least = Math.min(least, Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t));
  }
  return y > clearLine(photo, x) ? least : -least;
}

/** How solid the stone is there: it comes out of the still's own mist and goes into the page's black. */
export function solidAt(s: Shore, x: number, y: number): number {
  const wisp = Math.sin(x * 0.021 + y * 0.013) * 11 + Math.sin(x * 0.047 - y * 0.031 + 1) * 8 + Math.sin(y * 0.058 + x * 0.012) * 6;
  const mist = smoothstep(-16, s.kind === "phone" ? 60 : 96, under(s.photo, x, y) + wisp);
  const low = 1 - smoothstep(s.height - (s.kind === "phone" ? 34 : 60), s.height - 4, y);
  return mist * low;
}
