/**
 * Where the tumbleweeds roll, measured from the DOM in skin space (CSS px from
 * the skin layer's top-left): the ground lines of the backdrop picture, the
 * standing figure they pass behind, and the canvas band they live in.
 *
 * Positions come from the authored image fractions (params.ts), mapped through
 * the picture as it is actually shown (desktop: full height, right-aligned;
 * phone: object-fit cover with a focal object-position).
 */

import type { TumbleweedParams } from "./params";

export const PHONE_WIDTH = 768;

export interface Layer {
  /** Ground line (skin y) and the radius a tumbleweed has at that depth. */
  ground: number;
  r: number;
}

export interface TumbleweedLayout {
  width: number;
  phone: boolean;
  /** Skin layer origin in page coordinates (for pointer and scroll maths). */
  pageX: number;
  pageY: number;
  /** Depth layers: 0 near, 1 mid, 2 far (phones use the first two). */
  layers: Layer[];
  horizon: number;
  /** The figure's span and feet: farther layers hide while behind it. */
  subjectLeft: number;
  subjectRight: number;
  subjectFoot: number;
  /** Tumbleweeds fade in between these x (desktop: the picture's dark left fade). */
  fadeFrom: number;
  fadeTo: number;
  /** Dust and bits fade out between these y (the picture's bottom fade). */
  bottomFadeFrom: number;
  bottomFadeTo: number;
  /** Highest a kick may lift a near tumbleweed (px). */
  maxRise: number;
  /** The canvas band, skin y. */
  bandTop: number;
  bandBottom: number;
  /** The hero's vertical extent, skin y (swipes count only over it). */
  heroTop: number;
  heroBottom: number;
}

export interface ImageMap {
  x: (f: number) => number;
  y: (f: number) => number;
}

/** Parses one `object-position` component ("60%", "left", "center"...) to 0..1. */
export function positionFraction(token: string | undefined, fallback = 0.5): number {
  if (!token) return fallback;
  const t = token.trim();
  if (t.endsWith("%")) {
    const n = Number(t.slice(0, -1));
    return Number.isFinite(n) ? n / 100 : fallback;
  }
  if (t === "left" || t === "top") return 0;
  if (t === "right" || t === "bottom") return 1;
  if (t === "center") return 0.5;
  return fallback;
}

/**
 * Maps image fractions to box coordinates for an image of natural size
 * nw x nh shown in a box (left, top, w, h). `cover` crops by the position.
 */
export function mapImage(
  box: { left: number; top: number; width: number; height: number },
  nw: number,
  nh: number,
  cover: boolean,
  posX: number,
  posY: number
): ImageMap {
  if (!cover || nw <= 0 || nh <= 0) {
    return { x: (f) => box.left + f * box.width, y: (f) => box.top + f * box.height };
  }
  const s = Math.max(box.width / nw, box.height / nh);
  const dw = nw * s;
  const dh = nh * s;
  const ox = box.left + (box.width - dw) * posX;
  const oy = box.top + (box.height - dh) * posY;
  return { x: (f) => ox + f * dw, y: (f) => oy + f * dh };
}

function visiblePicture(hero: Element): HTMLImageElement | null {
  for (const img of Array.from(hero.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]"))) {
    const rect = img.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return img;
  }
  return null;
}

/** Null until the picture is on screen and loaded. */
export function measureLayout(skin: HTMLElement, hero: HTMLElement, p: TumbleweedParams): TumbleweedLayout | null {
  const img = visiblePicture(hero);
  if (!img || !img.complete || img.naturalWidth === 0) return null;
  const origin = skin.getBoundingClientRect();
  const heroRect = hero.getBoundingClientRect();
  const rect = img.getBoundingClientRect();
  const style = getComputedStyle(img);
  const [px, py] = style.objectPosition.split(/\s+/);
  const map = mapImage(
    { left: rect.left - origin.left, top: rect.top - origin.top, width: rect.width, height: rect.height },
    img.naturalWidth,
    img.naturalHeight,
    style.objectFit === "cover",
    positionFraction(px),
    positionFraction(py)
  );
  const width = origin.width;
  const phone = window.innerWidth < PHONE_WIDTH;
  const heroTop = heroRect.top - origin.top;
  const heroBottom = heroRect.bottom - origin.top;
  const heroH = heroRect.height;
  const picBottom = rect.bottom - origin.top;
  const picTop = rect.top - origin.top;

  // The bottom of the picture fades out (desktop: 8% of the hero; phone: the
  // last quarter darkens under the logo). The near ground sits just inside.
  const visibleBottom = phone ? picBottom - 54 : heroBottom - heroH * 0.08;
  // A phone's near tumbleweed is a real presence in the small picture (owner,
  // Dec 10 2026: "nothing visible on phone"): ~66px across on a 390px screen.
  const rNear = phone ? Math.min(38, Math.max(24, width * 0.085)) : Math.min(50, Math.max(26, heroH * 0.075));
  const horizon = map.y(p.horizon);
  const nearGround = Math.max(
    horizon + rNear * 0.8,
    phone ? visibleBottom + 2 : Math.min(map.y(p.ground), visibleBottom + rNear * 0.35)
  );
  // Ground-plane perspective: size grows with the distance below the horizon.
  const depths = phone ? [1, 0.62] : [1, 0.62, 0.38];
  const layers = depths.map((t) => ({ ground: horizon + (nearGround - horizon) * t, r: rNear * t }));

  // A kick may lift the ball up to 40% of the picture, never into the faces.
  const ceiling = picTop + rect.height * 0.4;
  const maxRise = Math.max(rNear, Math.min(rNear * 5, nearGround - rNear * 2.3 - ceiling));
  const bandTop = Math.max(Math.min(heroTop, picTop), nearGround - maxRise - rNear * 2.8 - 12);
  const bandBottom = nearGround + rNear * 0.6 + 8;

  const fadeFrom = phone ? -1e4 : map.x(0.02);
  const fadeTo = phone ? -1e4 + 1 : map.x(0.2);

  return {
    width,
    phone,
    pageX: origin.left + window.scrollX,
    pageY: origin.top + window.scrollY,
    layers,
    horizon,
    subjectLeft: map.x(p.subjectLeft),
    subjectRight: map.x(p.subjectRight),
    subjectFoot: map.y(p.subjectFoot),
    fadeFrom,
    fadeTo,
    bottomFadeFrom: phone ? picBottom - 50 : heroBottom - heroH * 0.06,
    bottomFadeTo: phone ? picBottom - 26 : heroBottom,
    maxRise,
    bandTop,
    bandBottom,
    heroTop,
    heroBottom,
  };
}
