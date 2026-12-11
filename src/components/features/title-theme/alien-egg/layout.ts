/**
 * Where the egg stands, in layer space: beside the logo on desktop (its base a
 * little under the logo's foot), at the foot of the picture above the logo on
 * a phone.
 */

import { PHONE_WIDTH, heroLogoElement, relRect } from "../kit/hero-dom";
import { logoInkBox } from "../kit/logo-pixels";
import { clamp, type Rect } from "../kit/geometry";
import type { AlienEggParams } from "./params";

export interface EggScene {
  width: number;
  height: number;
  phone: boolean;
  /** The egg's height, px. */
  H: number;
  /** The middle of its base. */
  x: number;
  y: number;
}

/** Pure: the egg's height for a hero of this size. */
export function eggHeight(height: number, phone: boolean, size: number): number {
  return Math.round((phone ? clamp(height * 0.2, 78, 96) : clamp(height * 0.28, 112, 160)) * size);
}

/** The egg's width with its roots, in egg heights. */
const SPAN = 0.88;

/** Pure: where the egg's foot would be on desktop with nothing in its way: right beside the logo, standing on its baseline. */
export function eggSpot(width: number, height: number, params: AlienEggParams, logo: Rect | null): { H: number; x: number; y: number } {
  const H = eggHeight(height, false, params.size);
  const x = logo ? logo.left + logo.width + H * (0.12 + SPAN / 2) : width * 0.5;
  const y = clamp(params.y > 0 ? params.y * height : logo ? logo.top + logo.height : height * 0.66, H * 1.1, height - 14);
  return { H, x, y };
}

/**
 * Pure: the scene, given the hero's size and where the logo's letters are. The egg stands
 * BESIDE the logo, on its baseline: right of the last letter on desktop, and on a phone in
 * the margin right of the wordmark when it fits there (a little smaller if it must), else
 * in the seam above the logo. `textRight` = the right edge of any text of the title column
 * level with the egg: it stands clear of it.
 */
export function eggScene(width: number, height: number, phone: boolean, params: AlienEggParams, logo: Rect | null, textRight: number | null = null): EggScene {
  const H = eggHeight(height, phone, params.size);
  if (phone) {
    if (logo) {
      const right = logo.left + logo.width;
      const room = width - right - 3;
      if (room >= H * SPAN * 0.72) {
        const h = Math.round(Math.min(H, room / SPAN));
        return { width, height, phone, H: h, x: Math.min(right + 2 + h * SPAN * 0.56, width - 3 - h * SPAN * 0.5), y: Math.max(h * 1.05, logo.top + logo.height) };
      }
    }
    const x = clamp(width * params.phoneX, H * 0.5, width - H * 0.5);
    // No room beside the wordmark: its base in the seam between the picture and the logo.
    const y = logo ? logo.top - 4 : height * 0.5;
    return { width, height, phone, H, x, y: Math.max(H * 1.05, y) };
  }
  const spot = eggSpot(width, height, params, logo);
  const want = params.x > 0 ? params.x * width : spot.x;
  // Never on text: its belly and roots end half an egg from its middle.
  const x = clamp(textRight === null ? want : Math.max(want, textRight + H * 0.56), H * 0.6, width - H * 0.6);
  return { width, height, phone, H, x, y: spot.y };
}

/** Pure: how far the lips want to open (0..1) for a pointer `d` px from the egg's middle. */
export function openFor(d: number, H: number): number {
  const near = H * 1.0;
  const far = H * 2.7;
  const t = clamp((far - d) / (far - near), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Pure: one step of the lips toward `target`: slow to part, slower to close, never a snap. */
export function stepOpen(open: number, target: number, dt: number): number {
  const d = target - open;
  const rate = d > 0 ? clamp(d * 1.5, 0.05, 0.42) : clamp(d * 1.1, -0.3, -0.04);
  const next = open + rate * dt;
  return d > 0 ? Math.min(target, next) : Math.max(target, next);
}

/** Measures the hero. Reads layout: call on resize and while content streams in, never per frame. */
export function measureEggScene(layer: HTMLElement, section: HTMLElement, params: AlienEggParams): EggScene {
  const origin = layer.getBoundingClientRect();
  const phone = window.innerWidth < PHONE_WIDTH;
  const el = heroLogoElement(section);
  const r = el?.getBoundingClientRect();
  const box = r && r.width > 8 && r.height > 8 ? relRect(r, origin) : null;
  const ink = box && el instanceof HTMLImageElement && el.naturalWidth > 0 ? logoInkBox(el, box) : box;
  const width = Math.max(1, origin.width);
  const height = Math.max(1, origin.height);
  let textRight: number | null = null;
  if (!phone && ink) {
    // Text of the title column level with the egg (the tagline, badges): its right edge.
    const spot = eggSpot(width, height, params, ink);
    const band = { top: spot.y - spot.H * 0.98, bottom: spot.y + 2 };
    for (const t of Array.from(section.querySelectorAll("h1, h2, h3, p, blockquote, span, a, button, [role='button']"))) {
      if (layer.contains(t) || t.closest("[aria-hidden='true'], [data-title-fx], [data-testid='hero-logo']")) continue;
      const tr = t.getBoundingClientRect();
      const isText = t.matches("p, blockquote, h1, h2, h3");
      if (tr.width < 4 || tr.height < 4 || (tr.width > width * 0.6 && !isText)) continue;
      const b = relRect(tr, origin);
      if (b.top + b.height < band.top || b.top > band.bottom || b.left > ink.left + ink.width) continue;
      // A block of text is as wide as its box, but its words may stop short: measure the lines.
      let right = b.left + b.width;
      if (isText) {
        const range = document.createRange();
        range.selectNodeContents(t);
        right = Math.max(...Array.from(range.getClientRects()).map((r2) => r2.right - origin.left), b.left);
      }
      textRight = Math.max(textRight ?? -Infinity, right);
    }
  }
  return eggScene(width, height, phone, params, ink, textRight);
}
