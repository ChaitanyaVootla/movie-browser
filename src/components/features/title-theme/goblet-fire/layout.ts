/**
 * Where the Goblet stands and how big it is, from the hero's DOM. `placeGoblet`
 * is pure (tested); `measureGobletScene` reads layout and is called on resize
 * and while the hero's content streams in, never per frame.
 */

import type { GobletParams } from "./params";

export const PHONE_WIDTH = 768;
/** Desktop navbar height (DESIGN.md: exactly 64px). */
const NAVBAR = 64;

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface GobletScene {
  width: number;
  height: number;
  phone: boolean;
  /** On the logo's top line, or beside the logo when there is no room above it. */
  side: "top" | "beside";
  /** The cup's foot (bottom centre), hero px: it stands on the logo's top line. */
  footX: number;
  footY: number;
  /** Cup height and width at the lip, px. */
  cupH: number;
  cupW: number;
  /** The flame's resting height, px (it breathes 14/16..18/16 of this). */
  flameH: number;
  /** Where the burning scrap comes down: beside the title. */
  landX: number;
  landY: number;
  logo: Box | null;
}

/** Cup: flame height ratio (9% : 16% of the hero on desktop). */
const CUP_SHARE = 9 / 25;
/** The lip is a little wider than the cup is tall. */
const CUP_ASPECT = 0.96;
/** Tallest the flame gets (breath, swell and reach together), in resting heights. */
export const FLAME_MAX = 1.6;

/**
 * Desktop: cup 9% h and flame 16% h, standing on the logo's top line near
 * x = 0.24 w; shrunk if the tallest flame would reach the navbar. Phone: cup
 * and flame together 28% of the picture's height, beside the logo on its left
 * (the title block is centred and the face is just right of centre).
 */
export function placeGoblet(
  hero: { width: number; height: number; phone: boolean; logo: Box | null; pictureHeight: number },
  params: GobletParams
): GobletScene {
  const { width, height, phone, logo } = hero;
  if (phone) {
    const total = Math.max(110, hero.pictureHeight * 0.28) * params.size;
    let cupH = Math.round(total * CUP_SHARE);
    let flameH = Math.round(total - cupH);
    let cupW = Math.round(cupH * CUP_ASPECT);
    // Dec 10 2026: standing on the logo's left part put the flame beside Harry's head (the
    // face is just right of the picture's middle, above the centred logo). It stands BESIDE
    // the logo on its left now, in the gutter over the lake, level with the letters'
    // shoulder, whenever the gutter holds the cup; else on the logo's left end.
    const beside = logo !== null && logo.left >= cupW * 1.6 + 8;
    const footX = !logo ? width * 0.22 : beside ? logo.left - cupW * 0.75 - 6 : logo.left + cupW * 0.6;
    const footY = !logo ? hero.pictureHeight * 0.92 : beside ? logo.top + logo.height * 0.6 : logo.top + 2;
    // Room above for the tallest flame (the picture's top, under the status bar).
    const room = footY - cupH - 14;
    if (flameH * FLAME_MAX > room) {
      const k = Math.max(0.55, room / (flameH * FLAME_MAX));
      flameH = Math.round(flameH * k);
      cupH = Math.round(cupH * k);
      cupW = Math.round(cupH * CUP_ASPECT);
    }
    return {
      width,
      height,
      phone,
      side: beside ? "beside" : "top",
      footX,
      footY,
      cupH,
      cupW,
      flameH,
      // The scrap comes down right of the title block (the cup has the left).
      landX: logo ? Math.min(width - 24, logo.left + logo.width + cupW * 0.6) : Math.max(24, footX - cupW),
      landY: logo ? logo.top + logo.height * 0.55 : footY + cupH * 0.5,
      logo,
    };
  }
  let flameH = Math.round(Math.min(150, Math.max(64, height * 0.16)) * params.size);
  let cupH = Math.round(flameH * (9 / 16));
  let footX = width * params.x;
  let footY = height * 0.26 + cupH + flameH * 0.5;
  let side: GobletScene["side"] = "top";
  const fits = (y: number) => y - cupH - flameH * FLAME_MAX >= NAVBAR + 10;
  if (logo) {
    // Stand on the logo's top line, over its first third, never past its end.
    footY = logo.top + 2;
    const minX = logo.left + cupH * 0.6;
    const maxX = logo.left + logo.width - cupH * 0.6;
    footX = Math.min(Math.max(footX, minX), Math.max(minX, maxX));
    if (!fits(footY)) {
      // A tall logo set high leaves no room above it for the fire: stand beside
      // it instead, at its right end, level with the shoulder of its letters.
      side = "beside";
      footX = Math.min(width * 0.5, logo.left + logo.width + cupH * 0.95);
      footY = logo.top + logo.height * 0.6;
    }
  }
  if (!fits(footY)) {
    const k = Math.max(0.5, (footY - (NAVBAR + 10)) / (cupH + flameH * FLAME_MAX));
    flameH = Math.round(flameH * k);
    cupH = Math.round(cupH * k);
  }
  const cupW = Math.round(cupH * CUP_ASPECT);
  const logoRight = logo ? logo.left + logo.width : footX + cupW * 3;
  return {
    width,
    height,
    phone,
    side,
    footX,
    footY,
    cupH,
    cupW,
    flameH,
    // Beside the title, in the seam: right of the logo (and of the cup), low beside its letters.
    landX: Math.min(width * 0.5, Math.max(logoRight + cupW * 0.9, side === "beside" ? footX + cupW * 1.7 : 0)),
    landY: logo ? logo.top + logo.height * (side === "beside" ? 0.85 : 0.45) : footY + cupH,
    logo,
  };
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
  const h = img.naturalHeight * k;
  const centred = getComputedStyle(img).objectPosition.startsWith("50%");
  return {
    left: r.left - origin.left + (centred ? (r.width - w) / 2 : 0),
    top: r.top - origin.top + (r.height - h) / 2,
    width: w,
    height: h,
  };
}

/** Reads the hero. Call on resize and while content streams in, never per frame. */
export function measureGobletScene(layer: HTMLElement, section: HTMLElement, params: GobletParams): GobletScene {
  const origin = layer.getBoundingClientRect();
  const phone = window.innerWidth < PHONE_WIDTH;
  const img = section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
  const logo = img ? logoBox(img, origin) : null;
  const backdrop = section.querySelector<HTMLImageElement>("img[data-hero-backdrop]");
  const bd = backdrop?.getBoundingClientRect();
  const pictureHeight = bd && bd.height > 0 ? Math.min(bd.bottom - origin.top, origin.height) : origin.height * 0.52;
  return placeGoblet(
    { width: Math.max(1, origin.width), height: Math.max(1, origin.height), phone, logo, pictureHeight },
    params
  );
}
