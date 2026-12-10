/**
 * Where the shield stands, in layer space: its rim on the logo's letter tops.
 * Pure; the DOM reading is the kit's `watchLogoLedge`.
 */

import { NAVBAR_PX } from "../kit/hero-dom";
import { ledgeLevel, type LogoLedge } from "../kit/ledge";
import type { ShieldParams } from "./params";

export interface ShieldScene {
  width: number;
  height: number;
  phone: boolean;
  /** Radius, px. */
  R: number;
  /** The point of the ledge its rim rests on. */
  x: number;
  y: number;
}

/** Pure: the shield's radius for a hero of this size, limited by the room above the ledge. */
export function shieldRadius(height: number, phone: boolean, size: number, room: number): number {
  const want = (phone ? Math.min(46, Math.max(36, height * 0.085)) : Math.min(76, Math.max(52, height * 0.125))) * size;
  // Standing on its edge it is two radii tall; keep it under the navbar (desktop) or the top of the screen.
  return Math.round(Math.max(phone ? 26 : 34, Math.min(want, room / 2.06)));
}

/** Pure: the scene from the logo reading. */
export function shieldScene(ledge: LogoLedge, params: ShieldParams): ShieldScene {
  const { width, height, phone } = ledge;
  const ink = ledge.ink ?? { left: width * 0.05, top: height * 0.5, width: width * 0.32, height: height * 0.14 };
  const share = phone ? params.phoneX : params.x;
  const rough = shieldRadius(height, phone, params.size, 1e6);
  const cx = Math.min(width - rough - 6, Math.max(rough + 6, ink.left + ink.width * share));
  // It touches at a point: the letters right under its centre decide the level.
  const level = ledgeLevel(ledge.tops, ink, cx - rough * 0.22, cx + rough * 0.22, 0.2) ?? ink.top + ink.height * params.drop;
  const ceiling = phone ? 8 : NAVBAR_PX + 8;
  const R = shieldRadius(height, phone, params.size, level - ceiling);
  return { width, height, phone, R, x: cx, y: level + 1 };
}
