/** Where the atom hangs, how far the universe may go, and what it must keep off. Pure: feed it measured boxes in layer space. */
import { clamp, clearOf, type Circle, type Rect } from "../kit";

export interface HotDenseScene {
  width: number;
  height: number;
  phone: boolean;
  /** The hot point at rest, and half the length of an orbit, px. */
  x: number;
  y: number;
  a: number;
  still: Rect | null;
  logo: Rect | null;
  text: Rect | null;
  /** Px between the logo and the first line under it: the letters may move, the lines may not. */
  gap: number;
  faces: Circle[];
  /** How far the grown universe goes from the point, px: left, right, up, down. */
  reach: [number, number, number, number];
}
export interface HotDenseInput {
  width: number;
  height: number;
  phone: boolean;
  size: number;
  logo: Rect | null;
  still: Rect | null;
  /** Tagline, ratings, buttons. */
  text: Rect | null;
  faces: Circle[];
}
/** Share of the hero's height its half size takes: the atom spans 43% of it. */
const HALF_SHARE = 0.215;

export function placeHotDense(i: HotDenseInput): HotDenseScene {
  const spot = findSpot(i);
  const right = i.still ? i.still.left + i.still.width : i.width;
  return {
    ...spot,
    phone: i.phone,
    width: i.width,
    height: i.height,
    still: i.still,
    logo: i.logo,
    text: i.text,
    gap: i.logo && i.text ? clamp(i.text.top - i.logo.top - i.logo.height, 6, 34) : 20,
    faces: i.faces,
    reach: i.phone
      ? [spot.x * 1.15, Math.max(140, (i.width - spot.x) * 3), spot.y * 1.15, i.height * 0.55]
      : [clamp(spot.x * 1.12, 300, 900), clamp((right - spot.x) * 0.92, 300, 1300), i.height * 0.8, i.height * 0.8],
  };
}

type Spot = Pick<HotDenseScene, "x" | "y" | "a">;
const boxOf = (s: Spot): Rect => ({ left: s.x - s.a * 0.96, top: s.y - s.a, width: s.a * 1.92, height: s.a * 2 });

function findSpot(i: HotDenseInput): Spot {
  const l = i.logo ?? { left: i.width * 0.04, top: i.height * 0.35, width: i.width * 0.26, height: i.height * 0.3 };
  const right = l.left + l.width;
  if (i.phone) {
    const a = clamp(((i.width - right) / 2) * 0.78, 34, 48) * i.size;
    return { x: right + (i.width - right) / 2, y: l.top + l.height * 0.46, a };
  }
  const castLeft = Math.min(i.width, ...i.faces.map((f) => f.x - f.r));
  const wanted = clamp(i.height * HALF_SHARE, 84, 142) * i.size;
  // Between the title and the friends, over the telescope: the light has shelves to fall on.
  for (const k of [1, 0.92, 0.84, 0.76]) {
    const a = wanted * k;
    const spot = { a, x: right + clamp((castLeft - right) * 0.46, a * 1.12, a * 2.2), y: l.top + l.height * 0.24 };
    if (spot.x + a * 1.02 < castLeft && clearOf(boxOf(spot), i.faces)) return spot;
  }
  // Narrow screens: over the last letters, where the short first line of the title leaves room.
  const a = clamp(l.top * 0.8, 46, 80) * i.size;
  return { a, x: right - a * 0.16, y: l.top + l.height * 0.35 - a - 2 };
}
