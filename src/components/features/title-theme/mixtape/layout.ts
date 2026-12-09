/**
 * Where the cassette floats, in layer space (CSS px relative to the hero
 * section): on desktop above the title logo at about (0.17 w, 0.25 h), between
 * the navbar and the logo; on a phone beside the logo's top right. Pure
 * placement plus one measuring function (reads layout: call on resize only).
 */

import { FACE_H, FACE_W } from "./reels";

export const PHONE_WIDTH = 768;
/** Desktop navbar height (DESIGN.md: exactly 64px). */
const NAVBAR = 64;
export const ASPECT = FACE_H / FACE_W;

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface MixtapePlace {
  /** Centre of the cassette, layer px. */
  cx: number;
  cy: number;
  /** Width of the cassette's face, CSS px. */
  width: number;
  phone: boolean;
  /**
   * The scroll lag (CSS, over the first 600 px of scroll): how far it has moved
   * against the page by then. Desktop: down at 0.7 of the page's speed, so it
   * stays in view under the opaque navbar while the scroll winds it. Phone (no
   * top bar, the logo right under it): none.
   */
  driftX: number;
  driftY: number;
}

/** Height of the cassette's bounding box rolled by `rollDeg`, plus the float's travel. */
export function rolledHeight(width: number, rollDeg: number, float = 8): number {
  const a = (Math.abs(rollDeg) + 5) * (Math.PI / 180);
  return width * ASPECT * Math.cos(a) + width * Math.sin(a) + 2 * float;
}

/**
 * Pure: the cassette's place in a hero of `width` × `height` with the title logo at
 * `logo` (layer px; null when the title has no logo image).
 */
export function placeMixtape(
  width: number,
  height: number,
  phone: boolean,
  logo: Rect | null,
  size: number,
  rollDeg: number
): MixtapePlace {
  if (phone) {
    const block = Math.min(width - 32, Math.max(logo?.width ?? 0, 280));
    let w = Math.round(Math.max(84, block * 0.34) * size);
    w = Math.min(w, Math.round(width * 0.36));
    const h = rolledHeight(w, rollDeg, 5);
    // Beside the logo's top LEFT: the still's right side holds Rocket's and
    // Groot's faces right above the logo; its left is dark rock and space.
    const left = logo ? logo.left : width * 0.17;
    const top = logo ? logo.top : height * 0.44;
    const cx = Math.max(w * 0.55 + 8, left + w * 0.1);
    const cy = Math.max(h * 0.5 + 8, top - h * 0.5 - 2);
    return { cx, cy, width: w, phone, driftX: 0, driftY: 0 };
  }
  // Beside the logo's top right, in the still's dark space between the title and
  // the five (the direction's spot above the logo sits right under the navbar,
  // which turns opaque on the first scroll and would hide the scroll-wind). It
  // hangs back as the page scrolls (`.drift`), and the logo, to its left, never
  // passes under it.
  const right = logo ? logo.left + logo.width : width * 0.32;
  const limit = width * 0.56; // keep clear of the five on the right
  let w = Math.round(Math.max(110, Math.min(width * 0.12, 190)) * size);
  // A narrow window with a wide logo: shrink to fit between them, or (no room at
  // all) sit above the logo as the direction first drew it, without the lag.
  if (right + 26 + w > limit) w = Math.round((limit - right - 26) * 0.95);
  if (w < 96) return aboveLogo(width, height, logo, size, rollDeg);
  const h = rolledHeight(w, rollDeg);
  const cx = Math.min(limit - w * 0.5, right + 26 + w * 0.5);
  const top = logo ? logo.top : height * 0.36;
  const cy = Math.max(NAVBAR + 10 + h * 0.5, top + (logo ? Math.min(logo.height * 0.15, 24) : 0));
  return { cx: Math.round(cx), cy: Math.round(cy), width: w, phone, driftX: 0, driftY: 420 };
}

/** Above the logo, between the navbar and the logo (narrow desktop windows). */
function aboveLogo(width: number, height: number, logo: Rect | null, size: number, rollDeg: number): MixtapePlace {
  const ceiling = NAVBAR - 4;
  const floor = logo ? logo.top - 6 : height * 0.42;
  const room = Math.max(40, floor - ceiling);
  const fit = (room - 16) / rolledHeight(1, rollDeg, 0);
  const w = Math.round(Math.max(90, Math.min(Math.min(width * 0.13, 200) * size, fit)));
  const h = rolledHeight(w, rollDeg);
  const cy = Math.max(ceiling + h * 0.5, floor - h * 0.5);
  const cx = logo ? Math.max(logo.left + w * 0.6, Math.min(logo.left + logo.width - w * 0.6, width * 0.17)) : width * 0.17;
  return { cx: Math.round(cx), cy: Math.round(cy), width: w, phone: false, driftX: 0, driftY: 0 };
}

/** Measures the hero and the logo. Reads layout: call on resize and while content streams in, never per frame. */
export function measureMixtape(layer: HTMLElement, section: HTMLElement, size: number, rollDeg: number): MixtapePlace {
  const origin = layer.getBoundingClientRect();
  const width = Math.max(1, origin.width);
  const height = Math.max(1, origin.height);
  const phone = window.innerWidth < PHONE_WIDTH;
  const el = section.querySelector("[data-testid='hero-logo'] img") ?? section.querySelector("[data-testid='hero-logo']");
  let logo: Rect | null = null;
  if (el) {
    const r = el.getBoundingClientRect();
    if (r.width > 2 && r.height > 2) logo = { left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height };
  }
  return placeMixtape(width, height, phone, logo, size, rollDeg);
}
