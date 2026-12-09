/**
 * Where the Ring hangs, how big it is and where its floor is, from the hero's
 * DOM. `placeRing` is pure (tested); `measureRingScene` reads layout and is
 * called on resize and while the hero's content streams in, never per frame.
 */

import type { Box, RingScene } from "./motion";

export const PHONE_WIDTH = 768;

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
 * Desktop: outer diameter 13% of the hero's height, hung in the seam at
 * (0.43 w, 0.30 h), kept a ring's width clear of the logo. Phone: 18% of the
 * picture's height, at the right end of the title block.
 */
export function placeRing(h: HeroRects): RingScene {
  const { width, height, logo, phone } = h;
  if (phone) {
    const diameter = Math.max(34, Math.round(h.pictureHeight * 0.18));
    const r = diameter / 2;
    let homeX = width * 0.86;
    let homeY = h.pictureHeight * 0.82;
    if (logo) {
      homeX = Math.min(width - r - 12, logo.left + logo.width + r * 1.2);
      homeY = logo.top + Math.min(logo.height * 0.3, r);
      // No room beside the logo: sit above its right end instead.
      if (homeX - r < logo.left + logo.width + 2) {
        homeX = Math.min(width - r - 12, logo.left + logo.width - r);
        homeY = logo.top - r - 10;
      }
    }
    return { width, height, homeX, homeY, diameter, floorY: height - diameter * 0.2 - 8, logo };
  }
  const diameter = Math.round(Math.min(96, Math.max(56, height * 0.13)));
  const r = diameter / 2;
  let homeX = width * 0.43;
  const homeY = Math.max(64 + r + 24, height * 0.3);
  if (logo) homeX = Math.max(homeX, logo.left + logo.width + diameter * 0.9);
  homeX = Math.min(homeX, width - diameter * 2);
  return { width, height, homeX, homeY, diameter, floorY: height - diameter * 0.2 - 12, logo };
}

/** The logo's drawn image inside its box (object-fit: contain, left-aligned). */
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
export function measureRingScene(layer: HTMLElement, section: HTMLElement): RingScene {
  const origin = layer.getBoundingClientRect();
  const phone = window.innerWidth < PHONE_WIDTH;
  const img = section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
  const logo = img ? logoBox(img, origin) : null;
  const backdrop = section.querySelector<HTMLImageElement>("img[data-hero-backdrop]");
  const bd = backdrop?.getBoundingClientRect();
  const pictureHeight = bd && bd.height > 0 ? Math.min(bd.bottom - origin.top, origin.height) : origin.height * 0.52;
  return placeRing({ width: origin.width, height: origin.height, logo, pictureHeight, phone });
}
