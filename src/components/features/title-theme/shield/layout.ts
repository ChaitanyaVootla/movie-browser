/**
 * Where the crates and the shield stand, in layer space. Desktop: beside the
 * logo, right of its end, the crates on the logo's bottom line. Phone: the
 * crates stand on the logo's letters at its left end. Pure; the DOM reading is
 * the kit's `watchLogoLedge`.
 */

import { NAVBAR_PX } from "../kit/hero-dom";
import { ledgeLevel, type LogoLedge } from "../kit/ledge";
import { STACK, STAND } from "./crates";
import type { ShieldParams } from "./params";
import type { Throw } from "./throw";

export interface ShieldScene {
  width: number;
  height: number;
  phone: boolean;
  /** The shield's radius, px. */
  R: number;
  /** The crates: their left end and the ground they stand on. */
  left: number;
  ground: number;
  /** The point of the crate the shield's rim stands on. */
  x: number;
  y: number;
  /** The throw, in radii from that point. */
  to: Throw;
}

/** Pure: the shield's radius for a hero of this size, limited by the room above the ground. */
export function shieldRadius(height: number, phone: boolean, size: number, room: number): number {
  const want = (phone ? Math.min(38, Math.max(32, height * 0.085)) : Math.min(72, Math.max(54, height * 0.122))) * size;
  // Crate + shield standing on it is about three radii tall.
  return Math.round(Math.max(phone ? 24 : 34, Math.min(want, room / (STAND.y + 2.05))));
}

/** Pure: the scene from the logo reading. */
export function shieldScene(ledge: LogoLedge, params: ShieldParams): ShieldScene {
  const { width, height, phone } = ledge;
  const ink = ledge.ink ?? { left: width * 0.05, top: height * 0.5, width: width * 0.32, height: height * 0.14 };
  const ceiling = phone ? 6 : NAVBAR_PX + 8;
  let left: number;
  let ground: number;
  if (phone) {
    left = Math.max(4, ink.left + ink.width * params.phoneX - 2);
    const rough = shieldRadius(height, true, params.size, 1e6);
    ground = (ledgeLevel(ledge.tops, ink, left, left + STACK.w * rough, 0.2) ?? ink.top + ink.height * params.drop) + 2;
  } else {
    left = ink.left + ink.width + width * params.gap;
    ground = ink.top + ink.height;
  }
  const R = shieldRadius(height, phone, params.size, ground - ceiling);
  if (!phone) left = Math.min(left, width * 0.58 - STACK.w * R);
  const x = left + STAND.x * R;
  const y = ground - STAND.y * R;
  // The throw: out to the far side, low across the picture, and back.
  const farX = width * params.reach;
  const farY = phone ? y - R * 0.6 : height * 0.84;
  return { width, height, phone, R, left, ground, x, y, to: { x: (farX - x) / R, y: (farY - y) / R, bulge: phone ? 0.35 : 0.55 } };
}
