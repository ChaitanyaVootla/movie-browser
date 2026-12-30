/** Where the eye hangs over the title, how deep the street lies, and where the still goes on narrow screens. Pure. */
import { clamp, lerp, NAVBAR_PX, smoothstep, type Point, type Rect } from "../kit";

/** The still this was fitted to, and its shape. */
export const PICTURE = "pYVpGk7U7brMCny0SxJUvTyPHmi";
export const RATIO = 3840 / 2160;
/** Him in shares of the still: from the knee on the left to the knee on the right, from the raised hand to the foot. */
export const HIM = { x0: 0.505, x1: 0.82, y0: 0.14, y1: 0.84 };

/** How softly the dark under the words ends to the right, metres. */
export const FADE = 130;

export interface Room {
  width: number;
  height: number;
  phone: boolean;
  /** The letters, which are the roofs. */
  ink: Rect;
  /** Pixels per metre at roof height: 1 where the title is 500 px wide. */
  u: number;
  /** The point straight below the eye when nobody leans. */
  nadir: Point;
  /** Eye to roofs and roofs to street, px. */
  eye: number;
  deep: number;
  /** The city lies left of the first x and has gone over into the photograph at the second; and all of it lies below the second of these y. */
  side: readonly [number, number];
  brow: readonly [number, number];
  /** Right of this there is only the photograph. */
  far: number;
  /** The words under the title: dark and quiet there. */
  words: Rect;
  /** The still on the layer. */
  picture: Rect;
}

export interface Page {
  ink: Rect;
  width: number;
  height: number;
  phone: boolean;
  /** The words under the title. */
  words: Rect;
}

/** The still as the page places it -> how to scale it, from its top right corner, so that he hangs clear above the title. 1 = leave it. */
export function shrink(page: Page, still: Rect): { scale: number; lift: number } {
  const { ink, width } = page;
  const right = ink.left + ink.width;
  const [left, foot] = [still.left + HIM.x0 * still.width, still.top + HIM.y1 * still.height];
  if (page.phone) return { scale: 0.86, lift: -0.075 * still.height };
  if (left > right + 14 || foot < ink.top) return { scale: 1, lift: 0 };
  const beside = (width - right - 18) / ((1 - HIM.x0) * still.width);
  const above = (ink.top - 4) / (HIM.y1 * still.height);
  return { scale: clamp(Math.max(beside, above), 0.4, 1), lift: 0 };
}

export function roomFor(page: Page, picture: Rect): Room {
  const { ink, width, height, phone } = page;
  const u = ink.width / 500;
  const lid = phone ? 40 : NAVBAR_PX - 18;
  const y = Math.max(lid, ink.top - (phone ? 0.98 : clamp(ink.top / 150, 0.95, 1.6)) * ink.height);
  // Little room above the title: look past its upper right corner instead.
  const air = smoothstep(0.3, 0.95, (ink.top - y) / ink.height);
  const nadir = { x: ink.left + ink.width * lerp(1.1, phone ? 0.66 : 0.7, air), y };
  const above = picture.top + HIM.y1 * picture.height < ink.top + 6;
  const him = picture.left + HIM.x0 * picture.width;
  const last = lerp(picture.left, him, above ? 0.5 : 0.88);
  const side: [number, number] = [above ? picture.left : Math.min(Math.max(ink.left + ink.width + 8, lerp(picture.left, him, 0.22)), last - 130 * u), last];
  const brow: [number, number] = above ? [picture.top + picture.height * 0.36, picture.top + picture.height * 0.86] : [height * 2, height * 3];
  const far = above ? width : Math.min(width, Math.max(last, page.words.left + page.words.width + (FADE + 2) * u));
  return { width, height, phone, ink, u, nadir, eye: 95 * u, deep: 228 * u, side, brow, far, words: page.words, picture };
}

/** How much smaller things are at this depth: 1 at the roofs. */
export const shrinkAt = (room: Room, z: number): number => 1 + z / room.eye;

/** A point of the world (measured at roof height) `z` px down -> where it shows. */
export function project(room: Room, nadir: Point, x: number, y: number, z: number): Point {
  const k = shrinkAt(room, z);
  return { x: nadir.x + (x - nadir.x) / k, y: nadir.y + (y - nadir.y) / k };
}

/** What shows here at this depth. */
export function unproject(room: Room, nadir: Point, x: number, y: number, z: number): Point {
  const k = shrinkAt(room, z);
  return { x: nadir.x + (x - nadir.x) * k, y: nadir.y + (y - nadir.y) * k };
}
