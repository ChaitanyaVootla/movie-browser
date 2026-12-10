/**
 * Where the candy sits, in layer space. Desktop: in the dark seam to the upper
 * right of the logo (authored shares of the hero). Phone: in the gap left of
 * the centred logo, else above its left end.
 */

import { NAVBAR_PX, PHONE_WIDTH, measureLogo } from "../kit/hero-dom";
import type { Rect } from "../kit/geometry";
import type { DalgonaParams } from "./params";

/** The tin's outer radius, in candy radii. */
export const TIN = 1.2;

export interface DalgonaScene {
  width: number;
  height: number;
  phone: boolean;
  cx: number;
  cy: number;
  /** The candy's radius, px. */
  R: number;
}

/** Pure: the scene for a hero of this size and its logo box (null = none). */
export function dalgonaScene(width: number, height: number, phone: boolean, params: DalgonaParams, logo: Rect | null): DalgonaScene {
  if (phone) {
    const gap = logo ? logo.left : width * 0.28;
    if (logo && gap >= 76) {
      const T = Math.min(50, (gap - 22) / 2) * Math.min(1.15, params.size);
      return { width, height, phone, cx: gap / 2 - 3, cy: logo.top + logo.height / 2, R: T / TIN };
    }
    // No room beside the logo: above its left end, on the foot of the picture.
    const T = 44 * params.size;
    const top = logo ? logo.top : height * 0.5;
    return { width, height, phone, cx: T + 12, cy: Math.max(T + 8, top - T - 10), R: T / TIN };
  }
  const R = Math.min(92, Math.max(58, height * 0.15)) * params.size;
  const T = R * TIN;
  const cx = Math.min(width - T - 8, Math.max(T + 8, width * params.x));
  const cy = Math.min(height - T - 8, Math.max(NAVBAR_PX + T + 6, height * params.y));
  return { width, height, phone, cx, cy, R };
}

/** Measures the hero. Reads layout: call on resize and while content streams in, never per frame. */
export function measureDalgonaScene(layer: HTMLElement, section: HTMLElement, params: DalgonaParams): DalgonaScene {
  const origin = layer.getBoundingClientRect();
  const width = Math.max(1, origin.width);
  const height = Math.max(1, origin.height);
  return dalgonaScene(width, height, window.innerWidth < PHONE_WIDTH, params, measureLogo(section, origin, 8));
}
