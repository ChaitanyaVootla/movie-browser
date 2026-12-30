/** Where the hook, the necklace and the water are. Pure. */
import { clamp, type LogoLedge, type Point, type Rect } from "../kit";

/** The pendant in stone units: bail top to the lowest little diamond, and the origin's place in it. */
export const PENDANT = { top: 1.0, bottom: -1.27, halfWidth: 1.17 } as const;

export interface HeartScene {
  /** px per stone unit. */
  unit: number;
  /** The logo's upper gilt line: where its hook begins, middle and thickness, and how far it runs on past the last letter first. */
  rail: { x: number; y: number; h: number; run: number };
  /** Where the chain lies in the hook. */
  cup: Point;
  /** Chain length from the cup to the pendant's bail. */
  drop: number;
  /** The water's surface. */
  water: number;
  /** Paint the still water at rest (there is free room under the pendant). */
  sea: boolean;
  width: number;
  height: number;
}

/** `tagline`: the words under the logo. The pendant hangs down to them, so where they reach it the gilt line runs on until it clears them. */
export function placeHeart(l: LogoLedge, size: number, tagline: Rect | null = null): HeartScene {
  const ink = l.ink ?? { left: l.width * 0.05, top: l.height * 0.43, width: l.width * 0.3, height: l.height * 0.17 };
  const tall = l.phone ? 52 * size : clamp(l.height * 0.255, 104, 230) * size;
  const unit = tall / (PENDANT.top - PENDANT.bottom);
  const rail = { x: ink.left + ink.width, y: ink.top + ink.height * 0.019, h: Math.max(2, ink.height * 0.046), run: 0 };
  if (tagline && !l.phone) {
    const pendantLeft = rail.x + unit * 0.36;
    const over = tagline.left + tagline.width + 14 - pendantLeft;
    rail.run = clamp(over, 0, unit * 2);
    rail.x += rail.run;
  }
  const x = Math.min(rail.x + unit * PENDANT.halfWidth + (l.phone ? 9 : unit * 0.36), l.width - unit * PENDANT.halfWidth - 5);
  const cup = { x, y: rail.y - (l.phone ? 27 : unit * 0.52) };
  const drop = l.phone ? 23 : unit * 1.02;
  const foot = cup.y + drop + tall;
  return { unit, rail, cup, drop, water: l.phone ? foot - 8 : Math.min(l.height - 78, foot + unit * 0.62), sea: !l.phone, width: l.width, height: l.height };
}
