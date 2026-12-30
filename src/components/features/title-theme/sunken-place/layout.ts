/** Where the cup stands and where the far window goes. Pure: fed with measured boxes. */
import { clamp, type Point, type Rect } from "../kit";
import { FRAME } from "./view";

/** The still, by its file name, and its size in the units used below. */
export const PICTURE = "nZQi8Mdk1aIlJn4jnOBkilOecH7";
export const SIZE = { width: 1280, height: 720 };
/** His head on the still, in shares: nothing of ours may stand on it. */
export const FACE = { left: 0.448, top: 0, right: 0.788, bottom: 0.86 };

/** Cup and saucer, and the spoon where it rests, in rim radii round the middle of the foot (y down). */
const BODY = { left: -1.7, right: 1.7, top: -1.78, bottom: 0.64 };
const SPOON = { left: -1.25, right: 0.1, top: -2.7, bottom: -1.7 };

export interface Seat {
  /** The middle of the cup's foot on the layer, and the rim's radius in px. */
  x: number;
  y: number;
  r: number;
}

const scaled = (b: typeof BODY, s: Seat): Rect => ({ left: s.x + b.left * s.r, top: s.y + b.top * s.r, width: (b.right - b.left) * s.r, height: (b.bottom - b.top) * s.r });
const meets = (a: Rect, b: Rect, gap: number) => a.left < b.left + b.width + gap && b.left < a.left + a.width + gap && a.top < b.top + b.height + gap && b.top < a.top + a.height + gap;

export const bodyBox = (s: Seat): Rect => scaled(BODY, s);
/** The cup's canvas on the layer. */
export const canvasBox = (s: Seat): Rect => ({ left: s.x + FRAME.left * s.r, top: s.y - FRAME.top * s.r, width: (FRAME.right - FRAME.left) * s.r, height: (FRAME.top - FRAME.bottom) * s.r });

/** The hero as the dark sees it. */
export interface Room {
  width: number;
  height: number;
  phone: boolean;
  /** The cup had to go to the right edge: what floats there needs other places. */
  aside: boolean;
}
export interface Hero extends Room {
  /** The picture on the layer. */
  picture: Rect;
  /** The title's words, lines and buttons. */
  words: readonly Rect[];
}

/** The rim radius it would like, px. */
const WISH = (h: Hero) => (h.phone ? clamp(h.width * 0.094, 32, 46) : clamp(h.height * 0.168, 58, 104));

/** Stands it at the foot of the picture, as big as there is room between the words and his face; null = no room. */
export function seat(h: Hero): Seat | null {
  const p = h.picture;
  const face: Rect = { left: p.left + p.width * FACE.left, top: p.top, width: p.width * (FACE.right - FACE.left), height: p.height * FACE.bottom };
  const wish = WISH(h);
  // Phones: over the picture's lower left, clear of the title under it.
  const floor = h.phone ? p.top + p.height * 0.86 : h.height * 0.945;
  const title = Math.max(...h.words.map((w) => w.left + w.width), 0);
  const middle = h.phone ? p.width * 0.2 : (Math.min(title, face.left) + face.left) / 2;
  for (let k = 1; k >= 0.52; k -= 0.04) {
    const r = wish * k;
    let best: Seat | null = null;
    for (let x = -BODY.left * r + 4; x <= h.width - BODY.right * r - 4; x += 4) {
      const s = { x, y: floor - BODY.bottom * r, r };
      const [body, spoon] = [scaled(BODY, s), scaled(SPOON, s)];
      if (meets(body, face, 2) || meets(spoon, face, 0)) continue;
      if (h.words.some((w) => meets(body, w, 6) || meets(spoon, w, 2))) continue;
      if (!best || Math.abs(x - middle) < Math.abs(best.x - middle)) best = s;
    }
    if (best) return best;
  }
  return null;
}

/** The way a point goes round the cup, in the spoon's angle; null too close to the middle to tell. The rim lies flat, so the hand's circle is a flat ellipse. */
export function wayRound(s: Seat, at: Point): { angle: number; far: number } | null {
  const [x, y] = [(at.x - s.x) / s.r, (at.y - (s.y - 1.24 * s.r)) / s.r / 0.62];
  const far = Math.hypot(x, y);
  return far < 0.22 ? null : { angle: Math.atan2(y, x), far };
}
