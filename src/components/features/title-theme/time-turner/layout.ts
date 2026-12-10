/**
 * Where the Time-Turner hangs and how big it is, from the hero's DOM.
 * `placeTurner` is pure (tested); `measureTurnerScene` reads layout and is
 * called on resize and while the hero's content streams in, never per frame.
 */

import type { TurnerScene } from "./motion";

export const PHONE_WIDTH = 768;

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface HeroRects {
  width: number;
  height: number;
  /** The drawn logo, in hero px. */
  logo: Box | null;
  /** The backdrop picture's height on screen (the phone hero stacks the text under it). */
  pictureHeight: number;
  phone: boolean;
}

/**
 * Desktop: outer ring 22% of the hero's height across, hung in the seam at
 * hung just RIGHT of the logo, level with its middle, a quarter of a ring clear of
 * its right end (the owner found it odd hanging out in the middle of the hero),
 * the chain running up out of the top. Phone: 22% of the picture's height (at
 * least 72 px), right of the centred logo when there is room beside it, else at
 * the picture's top right above the title block.
 */
export function placeTurner(h: HeroRects): TurnerScene {
  const { width, height, logo, phone } = h;
  if (phone) {
    const diameter = Math.round(Math.min(110, Math.max(72, h.pictureHeight * 0.22)));
    const r = diameter / 2;
    if (logo && logo.left + logo.width + 14 + diameter + 8 <= width) {
      const homeX = logo.left + logo.width + 14 + r;
      const homeY = logo.top + logo.height / 2;
      return { width, height, homeX, homeY, diameter, pivotY: -diameter * 0.6 };
    }
    const homeX = Math.min(width - diameter * 0.75 - 10, width * 0.7);
    let homeY = Math.max(diameter * 1.15, h.pictureHeight * 0.4);
    if (logo) homeY = Math.min(homeY, logo.top - diameter * 0.75 - 6);
    homeY = Math.max(diameter * 0.9, homeY);
    return { width, height, homeX, homeY, diameter, pivotY: -diameter * 0.6 };
  }
  const diameter = Math.round(Math.min(160, Math.max(90, height * 0.22)));
  const r = diameter / 2;
  let homeX = width * 0.42;
  let homeY = height * 0.34;
  if (logo) {
    homeX = logo.left + logo.width + r + Math.max(24, diameter * 0.25);
    homeY = logo.top + logo.height * 0.45;
  }
  homeX = Math.min(homeX, width - diameter * 2);
  homeY = Math.min(Math.max(64 + diameter * 0.75, homeY), height - diameter);
  return { width, height, homeX, homeY, diameter, pivotY: -diameter * 0.6 };
}

/** The logo's drawn image inside its box (object-fit: contain). */
function logoBox(img: HTMLImageElement, origin: DOMRect): Box | null {
  const r = img.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return null;
  if (!img.complete || img.naturalWidth === 0) {
    return { left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height };
  }
  const k = Math.min(r.width / img.naturalWidth, r.height / img.naturalHeight);
  const w = img.naturalWidth * k;
  const hgt = img.naturalHeight * k;
  // Centred on phones (the title block is centred), left-aligned on desktop.
  const centred = getComputedStyle(img).objectPosition.startsWith("50%");
  return {
    left: r.left - origin.left + (centred ? (r.width - w) / 2 : 0),
    top: r.top - origin.top + (r.height - hgt) / 2,
    width: w,
    height: hgt,
  };
}

/** Reads the hero. Call on resize and while content streams in, never per frame. */
export function measureTurnerScene(layer: HTMLElement, section: HTMLElement): TurnerScene {
  const origin = layer.getBoundingClientRect();
  const phone = window.innerWidth < PHONE_WIDTH;
  const img = section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
  const logo = img ? logoBox(img, origin) : null;
  const backdrop = section.querySelector<HTMLImageElement>("img[data-hero-backdrop]");
  const bd = backdrop?.getBoundingClientRect();
  const pictureHeight = bd && bd.height > 0 ? Math.min(bd.bottom - origin.top, origin.height) : origin.height * 0.52;
  return placeTurner({ width: origin.width, height: origin.height, logo, pictureHeight, phone });
}
