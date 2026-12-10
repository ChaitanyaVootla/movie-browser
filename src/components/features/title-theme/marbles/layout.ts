/**
 * Where the bowl stands, in layer space: its foot on the logo's letter tops,
 * and the ground the marbles that spill out roll on (the same letter tops).
 * Pure; the DOM reading is the kit's `watchLogoLedge`.
 */

import type { Rect } from "../kit/geometry";
import { NAVBAR_PX } from "../kit/hero-dom";
import { ledgeLevel, type LogoLedge } from "../kit/ledge";
import type { MarblesParams } from "./params";
import { FOOT_Y, MARBLE_R, MOUTH_Y, type World } from "./sim";

export interface MarblesScene {
  width: number;
  height: number;
  phone: boolean;
  /** Bowl radius, px, and its centre. */
  R: number;
  cx: number;
  cy: number;
  /** Marble radius, px. */
  r: number;
  /** The box the marbles can be seen in (their canvas). */
  box: Rect;
  /** Where a new marble is let go, in bowl radii above the centre (negative). */
  dropFrom: number;
}

/** Pure: the bowl's radius for a hero of this size, limited by the room above the ledge. */
export function bowlRadius(height: number, phone: boolean, size: number, room: number): number {
  const want = (phone ? Math.min(40, Math.max(32, height * 0.09)) : Math.min(64, Math.max(48, height * 0.115))) * size;
  // The bowl is about 1.75 radii tall and a marble needs a little air above the lip.
  return Math.round(Math.max(phone ? 24 : 32, Math.min(want, room / 2.2)));
}

/** Pure: the scene and the marbles' world from the logo reading. */
export function marblesScene(ledge: LogoLedge, params: MarblesParams): { scene: MarblesScene; world: World } {
  const { width, height, phone } = ledge;
  const ink = ledge.ink ?? { left: width * 0.05, top: height * 0.5, width: width * 0.32, height: height * 0.14 };
  const rough = bowlRadius(height, phone, params.size, 1e6);
  const cx = Math.min(width - rough - 6, Math.max(rough + 6, ink.left + ink.width * (phone ? params.phoneX : params.x)));
  const fallback = ink.top + ink.height * params.drop;
  const level = ledgeLevel(ledge.tops, ink, cx - rough * 0.34, cx + rough * 0.34, 0.15) ?? fallback;
  const ceiling = phone ? 6 : NAVBAR_PX + 6;
  const R = bowlRadius(height, phone, params.size, level - ceiling);
  const cy = level + 4 - FOOT_Y * R;
  const top = Math.max(ceiling - 4, cy - 3.1 * R);
  const left = Math.max(0, Math.min(ink.left, cx - R) - 3 * R * MARBLE_R - 16);
  const right = Math.min(width, Math.max(ink.left + ink.width, cx + R) + 3 * R * MARBLE_R + 16);
  const bottom = Math.min(height, ink.top + ink.height + 46);
  const tops = ledge.tops;
  const scale = tops ? ink.width / tops.length : 1;
  const world: World = {
    ground: (x) => {
      const px = cx + x * R;
      if (px < ink.left || px > ink.left + ink.width) return Infinity;
      if (!tops) return (fallback - cy) / R;
      const t = tops[Math.max(0, Math.min(tops.length - 1, Math.round((px - ink.left) / scale)))];
      return Number.isFinite(t) ? (ink.top + t * scale - cy) / R : Infinity;
    },
    floorY: (bottom + 12 - cy) / R,
  };
  return {
    scene: { width, height, phone, R, cx, cy, r: MARBLE_R * R, box: { left, top, width: right - left, height: bottom - top }, dropFrom: Math.min(MOUTH_Y - 0.5, (top - cy) / R + MARBLE_R) },
    world,
  };
}
