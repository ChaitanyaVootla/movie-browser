/**
 * Where the gadget's tower frame stands, in layer space. Desktop: beside the
 * logo, right of its end, the floor on the logo's bottom line. Phone: on the
 * logo's letters at its left end. Pure; the DOM reading is the kit's `watchLogoLedge`.
 */

import { NAVBAR_PX } from "../kit/hero-dom";
import { ledgeLevel, type LogoLedge } from "../kit/ledge";
import { FRAME } from "./gadget-paint";
import type { GadgetParams } from "./params";

export interface GadgetScene {
  width: number;
  height: number;
  phone: boolean;
  /** The sphere's radius, px, and its rest centre. */
  R: number;
  cx: number;
  cy: number;
  /** The ground the frame stands on. */
  ground: number;
}

/** The frame's whole height and half-width, in sphere radii. */
export const FRAME_H = FRAME.foot - FRAME.top + 0.1;
export const FRAME_HALF = FRAME.half + 0.22;

/** Pure: the sphere's radius for a hero of this size, limited by the room above the ground. */
export function gadgetRadius(height: number, phone: boolean, size: number, room: number): number {
  const want = (phone ? Math.min(38, Math.max(32, height * 0.085)) : Math.min(66, Math.max(52, height * 0.118))) * size;
  return Math.floor(Math.max(phone ? 24 : 34, Math.min(want, room / FRAME_H)));
}

/** Pure: the scene from the logo reading. */
export function gadgetScene(ledge: LogoLedge, params: GadgetParams): GadgetScene {
  const { width, height, phone } = ledge;
  const ink = ledge.ink ?? { left: width * 0.05, top: height * 0.55, width: width * 0.32, height: height * 0.08 };
  const ceiling = phone ? 4 : NAVBAR_PX + 6;
  let left: number;
  let ground: number;
  if (phone) {
    left = Math.max(4, ink.left + ink.width * params.phoneX - 2);
    const rough = gadgetRadius(height, true, params.size, 1e6);
    ground = (ledgeLevel(ledge.tops, ink, left, left + FRAME_HALF * 2 * rough, 0.2) ?? ink.top + ink.height * params.drop) + 2;
  } else {
    left = ink.left + ink.width + width * params.gap;
    ground = ink.top + ink.height;
  }
  const R = gadgetRadius(height, phone, params.size, ground - ceiling);
  if (!phone) left = Math.min(left, width * 0.6 - FRAME_HALF * 2 * R);
  return { width, height, phone, R, cx: left + FRAME_HALF * R, cy: ground - FRAME.foot * R, ground };
}
