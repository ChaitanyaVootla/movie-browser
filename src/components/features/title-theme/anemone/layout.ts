/** Where the anemone sits: on the reef of the still, under the two fish and clear of every word. Pure. */
import { clearOf, type Circle, type Rect } from "../kit";

export interface Seat {
  /** Middle of the crown, layer px. */
  x: number;
  y: number;
  /** Half the crown's width with its tentacles. */
  r: number;
}
export interface SeatInput {
  width: number;
  height: number;
  phone: boolean;
  /** The still on screen (layer px). */
  picture: Rect;
  /** Words and buttons. */
  words: readonly Rect[];
  /** The fish of the still. */
  fish: readonly Circle[];
  size: number;
}
/** The two fish of the pinned still (shares of the picture): tail, body, face; face, chin, body. */
export const STILL_FISH: readonly (readonly [u: number, v: number, r: number])[] = [
  [0.205, 0.42, 0.045],
  [0.3, 0.43, 0.074],
  [0.375, 0.46, 0.052],
  [0.5, 0.46, 0.062],
  [0.56, 0.58, 0.092],
  [0.62, 0.43, 0.1],
];
/** Crown top, skirt and foot, in crown radii from its middle. */
export const TOP = 0.86;
export const FOOT = 0.92;
const GAP = 5;
/** How far the swell carries the tentacles past their rest. */
const SWAY = 0.17;
/** Where on the reef it likes to sit (share of the picture's width). */
const HOME_U = 0.24;

export const spotCircles = (picture: Rect, spots: readonly (readonly [number, number, number])[]): Circle[] =>
  spots.map(([u, v, r]) => ({ x: picture.left + u * picture.width, y: picture.top + v * picture.height, r: r * picture.width }));

/** How long the fish is, px: a little shorter than the crown's half width; larger against a small crown, or nobody finds him. */
export const fishLength = (s: Seat): number => Math.max(s.r * 0.86, Math.min(s.r * 1.12, 76));

/** The box the living part fills. */
export const bodyBox = (s: Seat): Rect => ({ left: s.x - s.r, top: s.y - s.r * TOP, width: s.r * 2, height: s.r * (TOP + FOOT) });

/** The outline as three boxes (dome, middle, foot): a plain box would keep it off everything its corners touch. */
function outline(s: Seat): Rect[] {
  return [
    { left: s.x - s.r * 0.62, top: s.y - s.r * TOP - GAP, width: s.r * 1.24, height: s.r * 0.5 },
    { left: s.x - s.r * (1 + SWAY) - GAP, top: s.y - s.r * 0.5, width: s.r * (2 + SWAY * 1.6) + GAP * 2, height: s.r * 1.1 },
    { left: s.x - s.r * 0.7, top: s.y, width: s.r * 1.4, height: s.r * FOOT },
  ];
}

/** The largest crown that fits on the reef; between equals, the one nearest its favourite spot. Null = no room. */
export function findSeat(o: SeatInput): Seat | null {
  const keepOut = [...o.words, ...o.fish];
  const most = (o.phone ? 50 : Math.min(190, Math.max(70, o.height * 0.235))) * o.size;
  const least = o.phone ? 32 : Math.max(48, o.height * 0.13);
  const home = o.picture.left + o.picture.width * HOME_U;
  let best: Seat | null = null;
  let bestScore = -Infinity;
  for (let r = most; r >= least; r -= Math.max(2, most * 0.03)) {
    const x0 = Math.max(o.phone ? r + 2 : r * 0.9, o.picture.left + o.picture.width * 0.02);
    const x1 = Math.min(o.width - r, o.picture.left + o.picture.width * 0.5);
    for (let x = x0; x <= x1; x += 6) {
      // The foot stays on the reef: the lowest quarter of the picture (a phone's picture ends above the title).
      const low = o.phone ? o.picture.top + o.picture.height * 1.03 : Math.min(o.height - 6, o.picture.top + o.picture.height * 0.94);
      for (let foot = low; foot >= o.picture.top + o.picture.height * 0.8; foot -= 6) {
        const s = { x, y: foot - r * FOOT, r };
        if (!outline(s).every((b) => clearOf(b, keepOut))) continue;
        const score = r / most - (Math.abs(x - home) / o.picture.width) * 1.1 - ((low - foot) / o.picture.height) * 0.25;
        if (score > bestScore) [best, bestScore] = [s, score];
      }
    }
  }
  return best;
}
