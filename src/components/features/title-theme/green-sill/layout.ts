/** Green sill: where window, sill, plant and the light on the wall are. Pure. */
import { clamp, type Point, type Rect } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface";

export const PICTURE = "A4gVKikhhRKvniMbCVuGBRBvDzo";

/** Glasses, nose, beard and cap in shares of the still. */
export const FACE: readonly (readonly [number, number])[] = [
  [0.72, -0.05], [0.705, 0.06], [0.678, 0.17], [0.675, 0.21], [0.62, 0.235], [0.58, 0.31], [0.553, 0.375], [0.555, 0.42], [0.572, 0.47], [0.598, 0.52], [0.622, 0.56],
  [0.612, 0.62], [0.602, 0.72], [0.585, 0.78], [0.582, 0.9], [0.572, 1.05], [1.05, 1.05], [1.05, -0.05],
];

export interface SillScene {
  width: number;
  height: number;
  phone: boolean;
  ink: Rect;
  still: Rect;
  corner: Point;
  texts: Rect[];
  people: Point[];
  /** The middle of the pot's foot, and css px per unit of the plant. */
  foot: Point;
  k: number;
  /** Where the wall ends and the window begins; far to the left when there is no wall. */
  jamb: number;
  /** The light of the window on the wall: its middle and half its size. */
  patch: Rect;
  /** Where the plant's shadow stands on the wall, and how big it is. */
  shade: { x: number; y: number; k: number };
}

/** The highest leaves reach this far above the foot, the widest this far to a side (units). */
export const TALL = 395;
export const WIDE = 175;

export function placeSill(s: SurfaceScene): SillScene {
  const { width, height, phone, ink, still, corner, texts, people } = s;
  const right = ink.left + ink.width;
  const face = still.left + 0.575 * still.width;
  // Where the title stands under his face there is only room above it.
  const above = phone || face < right + 60;
  const lower = texts.filter((r) => r.top > ink.top);
  let k: number;
  let foot: Point;
  let jamb = -999;
  if (above) {
    foot = { x: Math.max(face * 0.5, 40), y: ink.top - (phone ? 7 : 22) };
    k = clamp(Math.min((foot.y - 4) / TALL, (face * 0.56) / WIDE), 0.3, 1.1);
  } else {
    // The street begins where the still begins: on a wide screen the wall simply goes on to there.
    const texts1 = Math.max(right, still.left - 4, ...lower.map((r) => r.left + r.width));
    const room = face - texts1;
    foot = { x: 0, y: height - 0.058 * height };
    k = clamp(Math.min((foot.y - 6) / TALL, (room * 0.5 + 26) / WIDE), 0.42, 1.5);
    foot.x = texts1 + room * 0.5 - 14;
    jamb = Math.min(texts1 + 12, foot.x - 60 * k);
  }
  const wide = Math.min(ink.width * 0.62, 460);
  const patch = above
    ? { left: ink.left + ink.width * 0.46, top: ink.top + ink.height * 0.5, width: ink.width * 0.62, height: ink.height * 0.95 }
    : { left: ink.left + ink.width * 0.52, top: ink.top + ink.height * 0.36, width: wide, height: Math.min(ink.height * 1.12, ink.top + ink.height * 0.5) };
  const shadeK = (patch.height * 2.35) / TALL;
  return {
    width, height, phone, ink, still, corner, texts, people, foot, k, jamb, patch,
    shade: { x: ink.left + ink.width * 0.7, y: patch.top + patch.height * 1.12, k: shadeK },
  };
}
