/**
 * Where everything is, in the layer's css pixels. Pure. Numbers in shares of the still were measured on it: a new
 * image needs new ones.
 */
import { clamp, type Point, type Rect } from "../kit";

/** The still these numbers belong to. */
export const PICTURE_NAME = "2YYOTdAI7vN4Iid3ckvtfr4NhTE";
export const PICTURE = { width: 3840, height: 2160 } as const;

/** Him, in shares of the still: his two hands, the top of his head, and the light over him. */
const HAND_L = { x: 0.312, y: 0.4 };
const HAND_R = { x: 0.69, y: 0.44 };
const LIGHT = { x: 0.68, y: 0.05 };

export interface Hero {
  width: number;
  height: number;
  phone: boolean;
  /** The logo's box. */
  logo: Rect;
  /** Text and buttons under it. */
  rows: readonly Rect[];
  /** The still's own box, before we move it. */
  photo: Rect;
}

export interface Breach {
  x: number;
  y: number;
  left: number;
  right: number;
  up: number;
  down: number;
}

export interface Scene {
  width: number;
  height: number;
  phone: boolean;
  /** 1 on a hero 540 px high. */
  s: number;
  logo: Rect;
  /** All the text under the title as one box. */
  words: Rect;
  photo: Rect;
  /** How far the still is moved to the right. */
  shift: number;
  /** The hole that is always there: he stands in it. */
  breach: Breach;
  /** The still's light on the screen, and the point its shafts come from. */
  glow: Point;
  sun: Point;
  /** The eye: opposite this point, this far from the wall. */
  cam: { x: number; y: number; far: number };
  /** How thick the wall is. */
  thick: number;
  /** The title lies under him and not beside him. */
  under: boolean;
  /** The stone that lets go by itself: its light falls on the title. Under him the title has the light already. */
  home: { x: number; y: number; r: number } | null;
  /** Bare wall next to the title: where it is struck when nobody points anywhere. */
  spot: Point;
  /** Where broken stone comes to lie. */
  floor: number;
}

/** 0 in the middle of the hole round him, 1 on its edge, more in the wall. */
export function breachAt(b: Breach, x: number, y: number): number {
  const dx = (x - b.x) / (x < b.x ? b.left : b.right);
  const dy = (y - b.y) / (y < b.y ? b.up : b.down);
  return Math.hypot(dx, dy);
}

/** Where a point of the wall, `z` towards the eye, is seen. */
export function seenAt(cam: Scene["cam"], x: number, y: number, z: number): Point {
  const k = cam.far / (cam.far - z);
  return { x: cam.x + (x - cam.x) * k, y: cam.y + (y - cam.y) * k };
}

/** The still hangs on the right edge: it moves on until there is a good piece of wall between the title and his hand. */
export function shiftOf(h: Pick<Hero, "width" | "phone" | "logo" | "photo">, s: number): number {
  if (h.phone) return 0;
  const { photo, logo } = h;
  const hand = photo.left + HAND_L.x * photo.width;
  const room = Math.max(0, h.width - (photo.left + HAND_R.x * photo.width) - 26 * s);
  return Math.round(clamp(logo.left + logo.width + 370 * s - hand, 0, room));
}

export function sceneOf(h: Hero): Scene | null {
  const { width: W, height: H, phone, logo } = h;
  if (logo.width < 80 || h.photo.width < 100) return null;
  const s = phone ? 0.58 : clamp(Math.min(H / 540, W / 1000), 0.8, 1.3);
  const shift = shiftOf(h, s);
  const photo = { ...h.photo, left: h.photo.left + shift };
  const on = (p: Point): Point => ({ x: photo.left + p.x * photo.width, y: photo.top + p.y * photo.height });
  const [l, r, glow] = [on(HAND_L), on(HAND_R), on(LIGHT)];
  const x = (l.x + r.x) / 2;
  const y = (l.y + r.y) / 2;
  const right = logo.left + logo.width;
  const beside = l.x - right > 40 * s;
  // Beside the title the hole runs down to his feet; over the title it ends above the letters.
  const down = beside ? H * 1.02 - y : Math.max(40 * s, logo.top - 20 * s - y);
  const reach = phone ? 30 : 62 * s;
  const breach: Breach = { x, y, left: x - l.x + reach, right: Math.max(r.x - x + reach, phone || !beside ? 0 : W + 60 * s - x), up: Math.max(y * 1.55, 60 * s), down };
  const below = h.rows.filter((q) => q.top >= logo.top + logo.height - 6);
  const box = below.reduce<[number, number, number, number]>((b, q) => [Math.min(b[0], q.left), Math.min(b[1], q.top), Math.max(b[2], q.left + q.width), Math.max(b[3], q.top + q.height)], [1e4, 1e4, 0, 0]);
  const words = below.length ? { left: box[0], top: box[1], width: box[2] - box[0], height: box[3] - box[1] } : { left: logo.left, top: logo.top + logo.height + 20, width: logo.width, height: H - logo.top - logo.height - 40 };
  const edge = x - breach.left;
  const home = beside
    ? { x: Math.min(right + 0.36 * (edge - right), right + 116 * s), y: Math.max(logo.top - 66 * s, 92 * s), r: 52 * s }
    : null;
  const spot = home ? { x: home.x - 20 * s, y: home.y + 118 * s } : { x: Math.max(26, (breach.x - breach.left) * 0.42), y: logo.top - 74 * s };
  return {
    width: W, height: H, phone, s, logo, words, photo, shift, breach,
    glow,
    sun: beside ? { x: glow.x - 40 * s, y: glow.y - 210 * s } : { x: glow.x, y: glow.y - 60 * s },
    // From a little above: so the lower side of every hole is a ledge one sees, with the light on it.
    cam: { x: Math.min(W, x + 0.1 * W), y: Math.min(y - 0.06 * H, -0.06 * H), far: 960 * s },
    thick: 92 * s,
    under: !beside,
    home,
    spot,
    floor: H - 15 * s,
  };
}
