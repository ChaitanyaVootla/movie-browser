/**
 * Where the flux capacitor hangs, measured from the hero's DOM in layer space
 * (CSS px relative to the skin's layer). Desktop: beside the logo, up by its
 * top edge, so its light falls on the letters (above the logo when there is
 * room for the whole box there). Phone: large, in the empty sky of the
 * picture's top-left (the Back to the Future still has no face there), above
 * the car's nose, clear of the centred title.
 */

import type { FluxParams } from "./params";

export const PHONE_WIDTH = 768;
/** Desktop navbar height (DESIGN.md: exactly 64px). */
const NAVBAR = 64;
/** The box is a little narrower than tall. */
export const BOX_ASPECT = 0.9;
/** Room around the box for its hoses, its light spill and the bloom, in box heights. */
export const PAD = 0.62;

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface FluxScene {
  width: number;
  height: number;
  phone: boolean;
  placement: "above" | "beside" | "corner" | "free";
  /** Box height and width (CSS px). */
  S: number;
  W: number;
  /** The box's top-left corner. */
  boxLeft: number;
  boxTop: number;
  /** The canvases: the box plus PAD on every side. */
  canvas: Rect;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function withCanvas(base: Omit<FluxScene, "canvas">): FluxScene {
  const pad = Math.round(base.S * PAD);
  return {
    ...base,
    boxLeft: Math.round(base.boxLeft),
    boxTop: Math.round(base.boxTop),
    canvas: {
      left: Math.round(base.boxLeft) - pad,
      top: Math.round(base.boxTop) - pad,
      width: base.W + pad * 2,
      height: base.S + pad * 2,
    },
  };
}

/**
 * Pure: the scene for a hero of this size. `heroH` is the picture's height on
 * a desktop (the section can run past it); `logo` the logo's drawn box;
 * `picture` the backdrop's box (used on a phone).
 */
export function fluxScene(
  width: number,
  height: number,
  phone: boolean,
  params: FluxParams,
  logo: Rect | null,
  picture: Rect | null = null,
  heroH: number = height
): FluxScene {
  if (phone) {
    // Dec 10 2026 (owner: "a tiny icon in the corner"): 42% of the picture's height, in the
    // empty sky of the picture's top-left. The DeLorean's nose (its headlight glow) starts
    // ~47% down the picture at ~14% across, so the box ends just above it.
    const picH = picture && picture.height > 80 ? picture.height : Math.min(height, width * 0.56);
    const S = Math.round(clamp(picH * 0.42, 64, 100) * params.size);
    const W = Math.round(S * BOX_ASPECT);
    const top = (picture ? Math.max(0, picture.top) : 0) + 8;
    return withCanvas({ width, height, phone, placement: "corner", S, W, boxLeft: 10, boxTop: top });
  }

  const h = Math.max(300, Math.min(height, heroH));
  const S = Math.round(clamp(h * 0.2, 72, 132) * params.size);
  const W = Math.round(S * BOX_ASPECT);
  const ceiling = NAVBAR + 14;

  if (!logo) {
    // No logo image (a text fallback): where the direction puts it, (0.14 w, 0.24 h).
    return withCanvas({
      width,
      height,
      phone,
      placement: "free",
      S,
      W,
      boxLeft: width * 0.14 - W / 2,
      boxTop: Math.max(ceiling, h * 0.24 - S / 2),
    });
  }

  const room = logo.top - 12 - ceiling;
  if (room >= S) {
    // The whole box fits above the logo: there, over its first letters.
    return withCanvas({
      width,
      height,
      phone,
      placement: "above",
      S,
      W,
      boxLeft: logo.left + Math.min(logo.width * 0.08, 24),
      boxTop: logo.top - 12 - S,
    });
  }

  // Beside the logo, up by its top edge (its light falls down-left onto the letters).
  const gap = Math.round(S * 0.24);
  const hose = S * 0.36;
  const left = logo.left + logo.width + gap;
  if (left + W + hose <= width * 0.52) {
    return withCanvas({
      width,
      height,
      phone,
      placement: "beside",
      S,
      W,
      boxLeft: left,
      boxTop: Math.max(ceiling, logo.top - S * 0.45),
    });
  }

  // A wide logo on a narrow desktop: a smaller box above it, never smaller than ~60px.
  const small = Math.max(60, Math.min(S, room));
  return withCanvas({
    width,
    height,
    phone,
    placement: "above",
    S: small,
    W: Math.round(small * BOX_ASPECT),
    boxLeft: logo.left + Math.min(logo.width * 0.08, 24),
    boxTop: Math.max(ceiling - 8, logo.top - 10 - small),
  });
}

// ---- DOM -------------------------------------------------------------------------------

function objectPosition(img: HTMLImageElement): { x: number; y: number } {
  const pos = getComputedStyle(img).objectPosition.split(/\s+/);
  const share = (v: string | undefined, fallback: number) => {
    if (!v) return fallback;
    if (v === "left" || v === "top") return 0;
    if (v === "right" || v === "bottom") return 1;
    if (v === "center") return 0.5;
    const m = v.match(/^(-?[\d.]+)%$/);
    return m ? Number(m[1]) / 100 : fallback;
  };
  return { x: share(pos[0], 0.5), y: share(pos[1], 0.5) };
}

/** Where an object-fit: contain image is actually drawn inside its box. */
export function containedRect(box: Rect, natural: { w: number; h: number }, pos: { x: number; y: number }): Rect {
  if (natural.w <= 0 || natural.h <= 0) return box;
  const s = Math.min(box.width / natural.w, box.height / natural.h);
  const w = natural.w * s;
  const hh = natural.h * s;
  return { left: box.left + (box.width - w) * pos.x, top: box.top + (box.height - hh) * pos.y, width: w, height: hh };
}

/** Measures the hero. Reads layout: call on resize and while content streams in, never per frame. */
export function measureFluxScene(layer: HTMLElement, section: HTMLElement, params: FluxParams): FluxScene {
  const origin = layer.getBoundingClientRect();
  const width = Math.max(1, origin.width);
  const height = Math.max(1, origin.height);
  const phone = window.innerWidth < PHONE_WIDTH;
  const toLayer = (r: DOMRect): Rect => ({ left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height });

  let picture: Rect | null = null;
  const pic = section.querySelector<HTMLImageElement>("img[data-hero-backdrop]");
  const pr = pic?.getBoundingClientRect();
  if (pr && pr.height > 80) picture = toLayer(pr);
  const heroH = !phone && picture ? picture.top + picture.height : height;

  let logo: Rect | null = null;
  const img = section.querySelector("[data-testid='hero-logo'] img");
  if (img instanceof HTMLImageElement && img.naturalWidth > 0) {
    const box = img.getBoundingClientRect();
    if (box.width > 4 && box.height > 4) {
      logo = containedRect(toLayer(box), { w: img.naturalWidth, h: img.naturalHeight }, objectPosition(img));
    }
  }
  return fluxScene(width, height, phone, params, logo, picture, heroH);
}
