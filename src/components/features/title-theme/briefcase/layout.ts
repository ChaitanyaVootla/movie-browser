/**
 * Where the briefcase lies: below and right of the logo on desktop (under the
 * guns in the Pulp Fiction still, on the dark of the suits, off the faces), and
 * in the picture's bottom-left above the logo on a phone. Positions are CSS px
 * in the layer's space.
 */

import { heroLogoElement, measureBackdrop, measureLogo, PHONE_WIDTH } from "../kit/hero-dom";
import { clamp, type Rect } from "../kit/geometry";
import type { BriefcaseParams } from "./params";

/** The case seen from the front and a little above, in case widths. */
export const CASE = {
  /** The lid's top as seen (foreshortened depth). */
  top: 0.24,
  /** The front: the lid's rim over the base. */
  rim: 0.076,
  base: 0.124,
  /** How far the lid's front edge rises: a hand's width. */
  lift: 0.17,
  /** The top's back edge is this much narrower on each side (perspective). */
  inset: 0.045,
} as const;

/** Closed height in case widths. */
export const CASE_HEIGHT = CASE.top + CASE.rim + CASE.base;

export interface BriefcaseScene {
  width: number;
  height: number;
  phone: boolean;
  /** Case width in px. */
  W: number;
  /** The middle of the case's bottom front edge (where it stands). */
  x: number;
  y: number;
  /** The seam's middle (where the light comes out). */
  gapX: number;
  gapY: number;
  /** The logo's box, or null (a text title). */
  logo: Rect | null;
  /** A click or tap inside this opens it. */
  hit: Rect;
}

/** Pure: the case for a hero of this size, its logo and its picture box. */
export function briefcaseScene(width: number, height: number, phone: boolean, params: BriefcaseParams, logo: Rect | null, picture: Rect | null): BriefcaseScene {
  let W: number;
  let x: number;
  let y: number;
  if (phone) {
    const picTop = picture && picture.height > 60 ? picture.top : 0;
    const picH = picture && picture.height > 60 ? picture.height : width * 0.5625;
    const floor = Math.min(picTop + picH, logo ? logo.top : Infinity) - 8;
    W = Math.round(clamp(picH * 0.54, 100, 128) * params.size);
    x = 12 + W / 2;
    y = Math.max(picTop + (CASE_HEIGHT + CASE.lift) * W + 8, floor);
  } else {
    W = Math.round(clamp(height * 0.44, 180, 260) * params.size);
    const logoRight = logo ? logo.left + logo.width : width * 0.38;
    const logoBottom = logo ? logo.top + logo.height : height * 0.55;
    x = Math.min(logoRight + 44 + W / 2, width * 0.56);
    y = clamp(logoBottom + (CASE_HEIGHT + CASE.lift) * W + 10, 64 + (CASE_HEIGHT + CASE.lift) * W + 24, height - 54);
  }
  const top = y - (CASE_HEIGHT + CASE.lift) * W;
  return {
    width,
    height,
    phone,
    W,
    x,
    y,
    gapX: x,
    gapY: y - CASE.base * W,
    logo,
    hit: { left: x - W * 0.56, top: top - W * 0.04, width: W * 1.12, height: y - top + W * 0.1 },
  };
}

export interface LogoMask {
  src: string;
  fit: string;
  position: string;
}

/** The logo image as the page draws it, for a light that falls on the letters only. Null for a text title. */
export function readLogoMask(section: HTMLElement): LogoMask | null {
  const el = heroLogoElement(section);
  if (!(el instanceof HTMLImageElement)) return null;
  const src = el.currentSrc || el.src;
  if (!src) return null;
  const cs = getComputedStyle(el);
  return { src, fit: cs.objectFit, position: cs.objectPosition };
}

/** Measures the hero. Reads layout: call on resize and while content streams in, never per frame. */
export function measureBriefcaseScene(layer: HTMLElement, section: HTMLElement, params: BriefcaseParams): BriefcaseScene {
  const origin = layer.getBoundingClientRect();
  const width = Math.max(1, origin.width);
  const height = Math.max(1, origin.height);
  const logo = measureLogo(section, origin);
  const backdrop = measureBackdrop(section, origin);
  return briefcaseScene(width, height, window.innerWidth < PHONE_WIDTH, params, logo, backdrop?.rect ?? null);
}
