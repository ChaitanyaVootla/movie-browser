/**
 * Where the idol and its pedestal stand, in layer space. Desktop: in the dark
 * seam right of the logo, the pedestal's top a little above the logo's bottom.
 * Phone: at the left edge, beside the logo's first line. Pure.
 */

import type { Rect } from "../kit/geometry";
import { NAVBAR_PX } from "../kit/hero-dom";
import type { IdolParams } from "./params";

export interface IdolScene {
  width: number;
  height: number;
  phone: boolean;
  /** The idol's height and the pedestal's half-width, px. */
  H: number;
  W: number;
  /** The centre of the pedestal's top face (the idol sits here). */
  x: number;
  y: number;
  /** The top of the room above it (dust starts here). */
  ceiling: number;
}

/** Pure: the idol's height for a hero of this size. */
export function idolHeight(height: number, phone: boolean, size: number): number {
  return Math.round((phone ? Math.min(62, Math.max(50, height * 0.135)) : Math.min(112, Math.max(84, height * 0.19))) * size);
}

/** Pure: the scene from the logo's box (null = no logo yet). */
export function idolScene(width: number, height: number, phone: boolean, logo: Rect | null, params: IdolParams): IdolScene {
  const ink = logo ?? { left: width * 0.05, top: height * 0.4, width: width * 0.32, height: height * 0.3 };
  const ceiling = phone ? 0 : NAVBAR_PX;
  let H = idolHeight(height, phone, params.size);
  const W = Math.round(H * 0.62);
  let x: number;
  let y: number;
  if (phone) {
    x = Math.max(W + 4, Math.min(width - W - 4, width * params.phoneX));
    y = ink.top + ink.height * params.phoneY;
  } else {
    x = Math.min(width * 0.56, ink.left + ink.width + width * params.gap);
    y = ink.top + ink.height - H * (0.62 + params.rise);
  }
  // Keep its head under the navbar / the top of the screen.
  const room = y - ceiling - 6;
  if (H > room) H = Math.max(phone ? 40 : 60, Math.round(room));
  return { width, height, phone, H, W: Math.round(H * 0.62), x, y, ceiling };
}
