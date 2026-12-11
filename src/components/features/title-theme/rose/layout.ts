/**
 * Where the bell stands, in layer space: beside the logo on desktop, in the
 * seam above the logo on a phone.
 */

import { PHONE_WIDTH, heroLogoElement, relRect } from "../kit/hero-dom";
import { logoInkBox } from "../kit/logo-pixels";
import { clamp, type Rect } from "../kit/geometry";
import type { RoseParams } from "./params";

export interface RoseScene {
  width: number;
  height: number;
  phone: boolean;
  /** The whole object's height (plinth, bell and knob), px. */
  H: number;
  /** The middle of the plinth's foot. */
  x: number;
  y: number;
}

/** Pure: the object's height for a hero of this size. */
export function roseHeight(height: number, phone: boolean, size: number): number {
  return Math.round((phone ? clamp(height * 0.23, 88, 108) : clamp(height * 0.37, 150, 204)) * size);
}

/** The plinth's width, in object heights. */
const SPAN = 0.56;

/**
 * Pure: the scene, given the hero's size and where the logo's letters are. The bell stands
 * BESIDE the logo on its baseline: right of the last letter on desktop, and on a phone in
 * the margin right of the wordmark when it fits there (a little smaller if it must), else
 * in the seam above the logo. Standing on the baseline it is above the tagline under the logo.
 */
export function roseScene(width: number, height: number, phone: boolean, params: RoseParams, logo: Rect | null): RoseScene {
  const H = roseHeight(height, phone, params.size);
  if (phone) {
    if (logo) {
      const right = logo.left + logo.width;
      const room = width - right - 3;
      if (room >= H * SPAN * 0.72) {
        const h = Math.round(Math.min(H, room / SPAN));
        return { width, height, phone, H: h, x: Math.min(right + 2 + h * SPAN * 0.56, width - 3 - h * SPAN * 0.5), y: Math.max(h * 1.02, logo.top + logo.height) };
      }
    }
    const x = clamp(width * params.phoneX, H * 0.32, width - H * 0.32);
    const y = logo ? logo.top - 6 : height * 0.5;
    return { width, height, phone, H, x, y: Math.max(H * 1.02, y) };
  }
  const autoX = logo ? logo.left + logo.width + H * (0.1 + SPAN / 2) : width * 0.5;
  const x = clamp(params.x > 0 ? params.x * width : autoX, H * 0.35, width - H * 0.35);
  const autoY = logo ? logo.top + logo.height : height * 0.66;
  const y = clamp(params.y > 0 ? params.y * height : autoY, H * 1.04, height - 10);
  return { width, height, phone, H, x, y };
}

/** Measures the hero. Reads layout: call on resize and while content streams in, never per frame. */
export function measureRoseScene(layer: HTMLElement, section: HTMLElement, params: RoseParams): RoseScene {
  const origin = layer.getBoundingClientRect();
  const phone = window.innerWidth < PHONE_WIDTH;
  const el = heroLogoElement(section);
  const r = el?.getBoundingClientRect();
  const box = r && r.width > 8 && r.height > 8 ? relRect(r, origin) : null;
  const ink = box && el instanceof HTMLImageElement && el.naturalWidth > 0 ? logoInkBox(el, box) : box;
  return roseScene(Math.max(1, origin.width), Math.max(1, origin.height), phone, params, ink);
}
