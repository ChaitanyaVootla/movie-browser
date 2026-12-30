/** X-ray plate: where the light boxes stand and how the films hang on them. Pure. */
import type { Point, Rect } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface";

export const PICTURE = "6iNSCYLziirL07cEuA3WKli211V";

/** He and what he holds, in shares of the still. */
export const MAN: readonly (readonly [number, number])[] = [
  [0.43, -0.05], [0.428, 0.1], [0.421, 0.19], [0.39, 0.235], [0.352, 0.3], [0.325, 0.4], [0.318, 0.47], [0.324, 0.62], [0.32, 0.75], [0.321, 0.85], [0.334, 0.94], [0.32, 1.05],
  [0.74, 1.05], [0.73, 0.94], [0.739, 0.85], [0.737, 0.72], [0.724, 0.62], [0.718, 0.45], [0.692, 0.32], [0.655, 0.26], [0.62, 0.2], [0.628, 0.08], [0.622, -0.05],
];

export interface Film extends Point {
  /** Half its size. */
  hx: number;
  hy: number;
  tilt: number;
}
export interface PlateScene {
  width: number;
  height: number;
  phone: boolean;
  ink: Rect;
  still: Rect;
  corner: Point;
  texts: Rect[];
  people: Point[];
  /** Left, top, right, bottom of up to three light boxes. */
  boxes: [number, number, number, number][];
  /** The chest with the title, the slices of a head, a hand, one slice large. The first and the last may be missing (no size). */
  films: [Film, Film, Film, Film];
}

const NONE: Film = { x: -9999, y: -9999, hx: 1, hy: 1, tilt: 0 };

export function placeFilms(s: SurfaceScene): PlateScene {
  const { width, height, phone, ink, still, corner, texts, people } = s;
  const right = ink.left + ink.width;
  const [from, to] = [still.left + 0.32 * still.width, still.left + 0.74 * still.width];
  const base = { width, height, phone, ink, still, corner, texts, people };
  const film = (x: number, y: number, hx: number, hy: number, tilt: number): Film => ({ x, y, hx, hy, tilt });
  if (phone) {
    const top = ink.top - 26;
    const h = (top - 22) / 2;
    const w = (from - 22) / 2;
    return {
      ...base,
      boxes: [[-30, top, width + 30, height + 30], [-30, -30, from - 6, top - 6], [to + 6, -30, width + 30, top - 6]],
      films: [film(width / 2 - 2, (top + height) / 2 + 12, width / 2 - 7, (height - top) / 2 + 2, -0.006), film((from - 10) / 2, h + 5, w, h, 0.03), film((to + width) / 2 + 4, h + 6, Math.min(w, (width - to - 18) / 2), h, -0.035), NONE],
    };
  }
  if (from < ink.left + ink.width * 0.6) {
    // He stands behind the title: the light boxes are beside his head only.
    const bottom = ink.top - 26;
    const h = (bottom - 46) / 2;
    const left = to - 0.03 * still.width;
    const w = (width - left - 38) / 4;
    return { ...base, boxes: [[left, 12, width + 30, bottom]], films: [NONE, film(left + 14 + w, 34 + h, w, Math.min(h, w * 1.7), 0.02), film(left + 26 + w * 3, 32 + h, w, Math.min(h, w * 1.6), -0.025), NONE] };
  }
  const room = from - 16 - right;
  const wide = room > 180;
  const edge = from - 16;
  // On a wide screen the big film grows: bare light beside the title would be all one sees.
  const chestRight = wide ? Math.max(right + 14, edge - height * 0.33 - 44, ...texts.map((r) => Math.min(r.left + r.width, edge - 120) + 10)) : edge - 12;
  const chest = film((chestRight - 16) / 2, height / 2 + 14, (chestRight + 16) / 2, height / 2 - 8, -0.007);
  const side = to + 14;
  const [mid, sideW] = [(side + width) / 2, width - side];
  if (!wide) {
    const w = sideW / 4 - 9;
    return {
      ...base,
      boxes: [[-40, 10, edge, height - 10], [side, 10, width + 40, 72 + w * 3.5]],
      films: [chest, film(side + 14 + w, 44 + w * 1.72, w, w * 1.72, 0.02), film(side + 24 + w * 3, 42 + w * 1.6, w, w * 1.6, -0.03), NONE],
    };
  }
  const gap = edge - chestRight;
  const w = Math.min((gap + 26) / 2, height * 0.165);
  const low = 38 + w * 3.44 + 12;
  const last = Math.min((height - 24 - low) / 2, w * 1.1);
  const hand = Math.min(sideW * 0.42, height * 0.25);
  return {
    ...base,
    boxes: [[-40, 10, edge, height - 10], [side, 10, width + 40, 74 + hand * 3.04]],
    films: [chest, film(edge - w - 11, 36 + w * 1.72, w, w * 1.72, 0.016), film(mid + 2, 42 + hand * 1.52, hand, hand * 1.52, -0.03), last > 40 ? film(edge - w - 8, low + last, w * 0.98, last, -0.035) : NONE],
  };
}
