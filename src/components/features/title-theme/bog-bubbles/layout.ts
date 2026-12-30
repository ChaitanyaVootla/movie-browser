/**
 * Pure: where the bog lies on this page. All lengths are in UNITS: one unit is a pixel of the logo at
 * 500 px wide, so the mud, the bubbles and the letters keep their proportions at every width.
 * The ground is a plane seen from above at a slant; the letters stand on its row Z = 0.
 */
import { between, clamp, createRng, lerp, smoothstep, type Point, type Rect } from "../kit";

export const PICTURE_NAME = "2Biv1mSzaaxWOqvcnDZn4GcYEAb";
export const PICTURE = { width: 1280, height: 720 } as const;
/** How deep the letters stand at rest. The smallest letter is 83 high: with a finger more it is still under a fifth. */
export const SUNK = 8;
export const MOST_ROWS = 8;
export const VENTS = 14;

export interface Camera {
  /** Screen x of the camera's axis, screen y of its horizon, its height over the mud and its focal length. */
  cx: number;
  horizon: number;
  height: number;
  focal: number;
}

/** A point `h` over the ground at (x, z), z towards the viewer. `w` is its scale, 1 on the letters' row. */
export function project(c: Camera, x: number, h: number, z: number): { x: number; y: number; w: number } {
  const w = c.focal / Math.max(1, c.focal - z);
  return { x: c.cx + x * w, y: c.horizon + (c.height - h) * w, w };
}
/** The spot of the ground under a point of the screen. */
export function ground(c: Camera, x: number, y: number): { x: number; z: number } {
  const w = Math.max(0.3, (y - c.horizon) / c.height);
  return { x: (x - c.cx) / w, z: c.focal * (1 - 1 / w) };
}

export interface Vent {
  x: number;
  z: number;
}
/** A place where a dome stands most of the time: clear of the text, the letters and him. */
export interface Seat extends Vent {
  /** Half its width when it is full. */
  room: number;
}
export type Kind = "wide" | "tight" | "upright" | "phone";
export interface Bog {
  kind: Kind;
  /** CSS pixels per unit. */
  unit: number;
  width: number;
  height: number;
  /** What the canvas covers. */
  area: Rect;
  cam: Camera;
  /** The logo's picture. */
  logo: Rect;
  /** The mud line on the letters. */
  foot: number;
  /** Outline of the mud on the screen. */
  shore: Point[];
  rows: Rect[];
  photo: Rect;
  /** He stands right of this. */
  him: number;
  /** How large the mud's own forms are: larger on a phone, where the page is small. */
  grain: number;
  vents: Vent[];
  seats: Seat[];
}
export interface Measured {
  width: number;
  height: number;
  phone: boolean;
  photo: Rect;
  logo: Rect;
  rows: readonly Rect[];
}

/** The foot of the still's grassy bank, in its own pixels: height, then how far right the mud reaches. */
const BANK: readonly (readonly [y: number, x: number])[] = [[250, 128], [330, 140], [420, 176], [520, 200], [590, 224], [640, 290], [675, 430], [700, 610], [722, 800]];
const HIS_LEFT = 475;

export function bankAt(y: number): number {
  if (y <= BANK[0][0]) return BANK[0][1];
  for (let i = 1; i < BANK.length; i++) {
    const [y1, x1] = BANK[i];
    const [y0, x0] = BANK[i - 1];
    if (y <= y1) return lerp(x0, x1, (y - y0) / (y1 - y0));
  }
  return BANK[BANK.length - 1][1];
}

/** Whether a point is inside the outline. */
export function inside(shore: readonly Point[], x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, j = shore.length - 1; i < shore.length; j = i++) {
    const [a, b] = [shore[i], shore[j]];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

const scaled = (r: Rect, k: number): Rect => ({ left: r.left / k, top: r.top / k, width: r.width / k, height: r.height / k });

export function bogOf(m: Measured): Bog {
  const unit = m.logo.width / 500;
  const [width, height] = [m.width / unit, m.height / unit];
  const [logo, photo] = [scaled(m.logo, unit), scaled(m.photo, unit)];
  const rows = m.rows.map((r) => scaled(r, unit)).slice(0, MOST_ROWS);
  const k = photo.width / PICTURE.width;
  const foot = logo.top + logo.height - SUNK;
  const cam: Camera = { cx: logo.left + logo.width / 2, horizon: foot - 289, height: 289, focal: 850 };
  const kind: Kind = m.phone ? "phone" : width - photo.width < 40 ? "upright" : photo.left < logo.left + logo.width ? "tight" : "wide";
  const him = photo.left + HIS_LEFT * k;
  // On a phone the mud starts right under his feet, so that some of it shows behind the letters.
  const far = kind === "phone" ? Math.max(foot - 106, photo.top + 640 * k) : foot - 56;
  const right = (y: number): number => {
    if (kind === "phone") return width + 40;
    const title = logo.left + logo.width + (kind === "wide" ? 34 : 12);
    const text = logo.left + 340;
    return Math.max(photo.left + bankAt((y - photo.top) / k) * k, lerp(title, text, smoothstep(foot + 24, foot + 130, y)));
  };
  const shore: Point[] = [];
  const end = right(far + 6);
  for (let i = 0; i <= 12; i++) shore.push({ x: lerp(-60, end, i / 12), y: far + 4 * Math.sin(i * 2.3 + 1) + (i === 12 ? 9 : 0) });
  for (let i = 1; i <= 12; i++) {
    const y = lerp(far + 6, height + 30, i / 12);
    shore.push({ x: right(y) + 5 * Math.sin(i * 1.9), y });
  }
  shore.push({ x: -60, y: height + 30 });
  const top = Math.max(0, logo.top - (kind === "phone" ? 90 : 120));
  const reach = kind === "phone" ? width : Math.min(width, Math.max(him + 4, logo.left + logo.width + 90, photo.left + 640 * k));
  const vents = ventsOf(cam, shore, { left: 0, top: far, width: reach, height: height - far });
  const bog = {
    kind, unit, width, height, cam, logo, foot, shore, rows, photo, him, vents,
    grain: kind === "phone" ? 1.6 : 1,
    seats: [],
    area: { left: 0, top, width: reach, height: height - top },
  };
  return { ...bog, seats: seatsOf(bog, far) };
}

/** How large a dome can stand at a spot and hide nothing: half its width, 0 for not at all. */
export function clearAt(b: Bog, x: number, z: number, most: number): number {
  const p = project(b.cam, x, 0, z);
  const word = { left: b.logo.left - 5, top: b.logo.top, width: b.logo.width + 10, height: b.foot - 3 - b.logo.top };
  const text = b.rows.map((r) => ({ left: r.left - 7, top: r.top - 5, width: r.width + 14, height: r.height + 8 }));
  for (let r = most; r >= 11; r -= 3) {
    const [half, top, low] = [r * p.w, p.y - r * p.w * 0.92, p.y + r * p.w * 0.36];
    const hits = (o: Rect) => p.x + half > o.left && p.x - half < o.left + o.width && low > o.top && top < o.top + o.height;
    if (hits(word) || text.some(hits) || low > b.height * 0.95) continue;
    if (p.x - half < -half * 0.5 || (b.kind === "phone" ? p.x + half > b.width + half * 0.5 : p.x + half > b.him - 12)) continue;
    if (!inside(b.shore, p.x + half * 0.9, p.y) || !inside(b.shore, p.x, low) || !inside(b.shore, p.x, p.y - half * 0.36)) continue;
    return r;
  }
  return 0;
}

/** Where the standing domes are: a large one close to the letters, the largest wherever there is most room, small ones spread out. */
function seatsOf(b: Bog, far: number): Seat[] {
  const rng = createRng(2001);
  const found: (Seat & { near: boolean })[] = [];
  for (let i = 0; i < 700; i++) {
    const [x, y] = [between(rng, 0, b.kind === "phone" ? b.width : b.him), between(rng, far + 6, b.height - 8)];
    const g = ground(b.cam, x, y);
    const room = clearAt(b, g.x, g.z, 74);
    if (room) found.push({ ...g, room, near: Math.abs(y - b.foot) < 66 });
  }
  const out: Seat[] = [];
  const apart = (s: Seat, r: number) => out.reduce((n, o) => Math.min(n, Math.hypot(s.x - o.x, s.z - o.z) - o.room - r), 400);
  const take = (most: number, worth: (s: (typeof found)[number]) => number) => {
    let best: Seat | null = null;
    let top = 0;
    for (const s of found) {
      const room = Math.min(s.room, most);
      const w = apart(s, room) < 8 ? 0 : worth({ ...s, room });
      if (w > top) [best, top] = [{ x: s.x, z: s.z, room }, w];
    }
    if (best) out.push(best);
  };
  take(48, (s) => (s.near ? s.room : 0));
  take(74, (s) => s.room);
  for (const most of b.kind === "phone" ? [44, 32, 24] : [30, 22, 15]) take(most, (s) => s.room + Math.min(apart(s, s.room), 170) * 0.22);
  return out;
}

/** Where the bog breathes: spots spread over it, each as far from the others as can be. */
function ventsOf(cam: Camera, shore: readonly Point[], box: Rect): Vent[] {
  const rng = createRng(808);
  const spots: Vent[] = [];
  for (let i = 0; i < 520; i++) {
    const x = between(rng, box.left, box.left + box.width);
    const y = between(rng, box.top + 6, box.top + box.height - 10);
    if (!inside(shore, x - 14, y) || !inside(shore, x + 26, y)) continue;
    spots.push(ground(cam, x, y));
  }
  const out: Vent[] = [];
  while (out.length < VENTS && spots.length) {
    let best = 0;
    let far = -1;
    spots.forEach((s, i) => {
      const d = out.reduce((n, o) => Math.min(n, Math.hypot(s.x - o.x, s.z - o.z)), 1e9) * (0.75 + 0.25 * ((i * 7919) % 13) / 13);
      if (d > far) [best, far] = [i, d];
    });
    out.push(spots.splice(best, 1)[0]);
  }
  return out;
}

/** How large a bubble may grow here without hiding the letters: in front of them it stays under their feet. */
export function roomAt(b: Bog, x: number, z: number): number {
  const p = project(b.cam, x, 0, z);
  const half = b.logo.width / 2;
  if (z > 6 && Math.abs(x) < half + 40) return clamp(((p.y - b.foot) / p.w) * 1.05 + 4, 6, 110);
  if (p.x > b.logo.left + b.logo.width - 20 && b.kind !== "phone") return clamp((b.him - p.x) / p.w - 14, 14, 110);
  return 110;
}

/** The spot a press at (x, y) means. Null off the bog. Close to the letters it goes under them, so that it lifts them and does not hide them. */
export function spotAt(b: Bog, x: number, y: number): { x: number; z: number } | null {
  const l = b.logo;
  const onTitle = x > l.left - 12 && x < l.left + l.width + 12 && y > l.top - 6 && y < b.foot + 26;
  if (!onTitle && !inside(b.shore, x, y)) return null;
  const g = ground(b.cam, x, Math.max(y, b.foot - 40));
  return onTitle ? { x: x - b.cam.cx, z: -8 } : g;
}
