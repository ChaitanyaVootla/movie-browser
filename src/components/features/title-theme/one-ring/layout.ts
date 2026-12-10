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
 * Beside the logo (owner, Dec 10 2026: "ring also can be to the side of logo").
 * Desktop: outer diameter 14% of the hero's height (at least 80% of the logo's
 * height, 72..116 px), hung just RIGHT of the wordmark, level with its middle,
 * a little more than the logo clearance (radius + 6, see `clearOfLogo`) away so
 * a pointer never makes it jump. Phone: right of the centred logo, level with
 * its middle, as large as the gutter allows (46..72 px); when the gutter is too
 * narrow, it hangs on the logo's top line over its right end instead
 * (26% of the picture's height, 46..64 px).
 */
export function placeRing(h: HeroRects): RingScene {
  const { width, height, logo, phone } = h;
  if (phone) {
    if (logo) {
      const right = logo.left + logo.width;
      // Clear of the letters by the logo clearance (r + 6), 8px from the screen's edge.
      const room = width - right - 6 - 8;
      if (room >= 46) {
        const diameter = Math.round(Math.min(72, room));
        const r = diameter / 2;
        return { width, height, homeX: right + 6 + r, homeY: logo.top + logo.height / 2, diameter, floorY: height - diameter * 0.2 - 8, logo };
      }
      const diameter = Math.round(Math.min(64, Math.max(46, h.pictureHeight * 0.26)));
      const r = diameter / 2;
      // On the logo: over its right end, its lower edge just on the letters' top line.
      const homeX = Math.min(width - r - 8, right - r - 4);
      const homeY = Math.max(r + 8, logo.top - r * 0.75);
      // The logo is its perch here, so it is not a keep-out for the drift.
      return { width, height, homeX, homeY, diameter, floorY: height - diameter * 0.2 - 8, logo: null };
    }
    const diameter = Math.max(46, Math.round(h.pictureHeight * 0.22));
    return { width, height, homeX: width * 0.82, homeY: h.pictureHeight * 0.8, diameter, floorY: height - diameter * 0.2 - 8, logo };
  }
  const want = Math.max(height * 0.14, logo ? logo.height * 0.8 : 0);
  const diameter = Math.round(Math.min(116, Math.max(72, want)));
  const r = diameter / 2;
  let homeX = width * 0.43;
  let homeY = Math.max(64 + r + 24, height * 0.3);
  if (logo) {
    homeX = logo.left + logo.width + r + Math.max(26, diameter * 0.32);
    homeY = logo.top + logo.height * 0.5;
  }
  homeX = Math.min(homeX, width - diameter * 2);
  homeY = Math.min(Math.max(64 + r + 16, homeY), height - diameter);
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
