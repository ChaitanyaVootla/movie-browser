/**
 * Where the Tesseract floats and how big it is, from the hero's DOM.
 * `placeCube` is pure (tested); `measureCubeScene` reads layout and is called
 * on resize and while the hero's content streams in, never per frame.
 */

import type { Box, CubeScene } from "./motion";

export const PHONE_WIDTH = 768;

export interface HeroRects {
  width: number;
  height: number;
  /** The drawn logo, in hero px. */
  logo: Box | null;
  /** The backdrop picture's height on screen (the phone hero stacks the text under it). */
  pictureHeight: number;
  phone: boolean;
  /** Size multiplier (params). */
  size: number;
}

/**
 * Desktop: edge 11.5% of the hero's height, floating just beyond the logo's
 * right end and a little above its middle, in the dark seam between the title
 * and the team; never over the logo. Phone: edge 10% of the width (39 px at
 * 390; the projected cube is about 55), at the logo's upper right end, over
 * the seam where the picture fades; above the logo when there is no room.
 */
export function placeCube(h: HeroRects): CubeScene {
  const { width, height, logo, phone } = h;
  if (phone) {
    const edge = Math.round(Math.max(30, Math.min(46, width * 0.1)) * h.size);
    const r = edge * 0.75;
    let homeX = width * 0.86;
    let homeY = h.pictureHeight * 0.82;
    if (logo) {
      homeX = Math.min(width - r - 8, logo.left + logo.width + edge * 0.6);
      homeY = logo.top + logo.height * 0.12;
      // No room beside the logo: float above its right end instead.
      if (homeX - edge * 0.5 < logo.left + logo.width) {
        homeX = Math.min(width - r - 8, logo.left + logo.width - r);
        homeY = logo.top - r - 12;
      }
    }
    return { width, height, homeX, homeY, edge, phone, logo };
  }
  const edge = Math.round(Math.min(84, Math.max(48, height * 0.115)) * h.size);
  // The projected cube reaches about 0.85 edge from its centre as it turns.
  const r = edge * 0.85;
  let homeX = width * 0.42;
  let homeY = Math.max(64 + r + 20, height * 0.36);
  if (logo) {
    homeX = Math.max(logo.left + logo.width + r + edge * 0.55, width * 0.3);
    homeY = Math.max(64 + r + 20, logo.top + logo.height * 0.22);
  }
  homeX = Math.min(homeX, width * 0.5);
  return { width, height, homeX, homeY, edge, phone, logo };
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
export function measureCubeScene(layer: HTMLElement, section: HTMLElement, size: number): CubeScene {
  const origin = layer.getBoundingClientRect();
  const phone = window.innerWidth < PHONE_WIDTH;
  const img = section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
  const logo = img ? logoBox(img, origin) : null;
  const backdrop = section.querySelector<HTMLImageElement>("img[data-hero-backdrop]");
  const bd = backdrop?.getBoundingClientRect();
  const pictureHeight = bd && bd.height > 0 ? Math.min(bd.bottom - origin.top, origin.height) : origin.height * 0.52;
  return placeCube({ width: origin.width, height: origin.height, logo, pictureHeight, phone, size });
}
