/**
 * Where the saber lies, measured from the hero's DOM in layer space (CSS px
 * relative to the saber's layer): under the logo like an underline, the hilt at
 * the logo's left end and the blade running right; above the logo when the gap
 * to the meta row is too small to hold it (the phone).
 */

import type { SaberParams } from "./params";

export const PHONE_WIDTH = 768;
/** Desktop navbar height (DESIGN.md: exactly 64px). */
const NAVBAR = 64;

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Circle {
  x: number;
  y: number;
  r: number;
}

export interface SaberScene {
  width: number;
  height: number;
  phone: boolean;
  /** "under": the saber is the logo's underline; "above": it lies over the logo's top edge. */
  placement: "under" | "above";
  /** Hilt length and body diameter. */
  L: number;
  D: number;
  /** The hilt's left end (the pommel) and the saber's centre line. */
  hiltX: number;
  y: number;
  /** Where the blade leaves the hilt. */
  emitterX: number;
  /** Full blade length, emitter to tip. */
  bladeLen: number;
  /** The white core's thickness and the blue glow's (about six times the core). */
  core: number;
  glow: number;
  /** The logo's drawn box (what the blade lights), or null when it has no image. */
  logo: Rect | null;
  /** The top of what sits under the logo (the meta row), when measured. */
  metaTop: number | null;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Pure: the scene for a hero of this size, given the logo's drawn box and the
 * top of whatever comes under it (the meta row). `heroH` is the picture's
 * height on a desktop (the section can run past it).
 */
export function saberScene(
  width: number,
  height: number,
  phone: boolean,
  params: SaberParams,
  logo: Rect | null,
  metaTop: number | null,
  heroH: number = height,
  face: Circle | null = null
): SaberScene {
  const h = Math.max(200, Math.min(height, heroH));
  const logoW = logo ? logo.width : width * (phone ? 0.4 : 0.26);
  // Desktop: 15% of the hero's height times `size`, but never so long (and so thick) that its
  // emitter no longer fits between the logo and the meta row on a big screen.
  const L = Math.round(
    phone ? clamp(logoW * 0.35, 48, 64) * params.size : clamp(h * 0.15 * params.size, 64, 112 * Math.max(1, params.size / 1.35))
  );
  const D = Math.max(7, Math.round(L * 0.165));
  // The core is the direction's 4px at a desktop hero (3 on a phone), whatever the hilt's size:
  // a thicker core and its glow would no longer fit between the logo and the meta row.
  const core = phone ? 3 : 4;
  const glow = core * 6;
  // What the saber needs vertically: the emitter's flare or the glow's bright body, whichever is
  // wider, and a little air (the glow's faint outer edge may brush what is next to it).
  const need = Math.max(D * 1.45, glow * 0.9) + (phone ? 3 : 4);

  if (!logo) {
    // No logo image (a text fallback): where the direction puts it on a desktop.
    const hiltX = width * (phone ? 0.08 : 0.05);
    const emitterX = hiltX + L;
    return {
      width,
      height,
      phone,
      placement: "under",
      L,
      D,
      hiltX,
      y: h * 0.63,
      emitterX,
      bladeLen: Math.max(L * 2, Math.min(width * (phone ? 0.6 : 0.34), width * (phone ? 0.94 : 0.45) - emitterX)),
      core,
      glow,
      logo: null,
      metaTop,
    };
  }

  const bottom = logo.top + logo.height;
  const gap = metaTop === null ? Infinity : metaTop - bottom;
  const under = gap >= need;
  const y = under
    ? bottom + Math.min(gap / 2, need / 2 + (phone ? 2 : 4))
    : Math.max(phone ? need / 2 + 4 : NAVBAR + need / 2 + 4, logo.top - need / 2 - (phone ? 2 : 4));
  const hiltX = phone ? Math.max(8, logo.left - L * 0.1) : logo.left;
  const emitterX = hiltX + L;
  let bladeLen: number;
  if (phone) {
    // As long as the logo is wide, and inside the screen.
    bladeLen = Math.min(logoW, width - 10 - emitterX);
  } else {
    const reach = Math.min(width * 0.34, width * 0.45 - emitterX);
    bladeLen = Math.max(reach, logo.left + logo.width + width * 0.02 - emitterX);
  }
  bladeLen = Math.max(L * 1.6, bladeLen);
  // Never across a face in the picture: the blade stops short of it (the glow's edge included).
  if (face) {
    const dy = Math.abs(face.y - y);
    const clear = face.r + glow * 0.6;
    if (dy < clear && face.x + clear > emitterX) {
      const stop = face.x - Math.sqrt(clear * clear - dy * dy) - glow * 0.4;
      bladeLen = Math.max(L * 1.2, Math.min(bladeLen, stop - emitterX));
    }
  }
  bladeLen = Math.round(bladeLen);
  return {
    width,
    height,
    phone,
    placement: under ? "under" : "above",
    L,
    D,
    hiltX: Math.round(hiltX),
    y: Math.round(y),
    emitterX: Math.round(emitterX),
    bladeLen,
    core,
    glow,
    logo,
    metaTop,
  };
}

/** The glow's bright body at rest reaches this far from the blade's axis (a share of `glow`). */
export const GLOW_BODY_HALF = 0.5;
/** Room the glow keeps from what lies under the saber, px. */
const META_CLEARANCE = 4;
/** The rest-state breath and hum already widen the glow by up to this share. */
const REST_SWELL = 0.075;

/**
 * Pure: how much wider (share of its rest width) the glow may swell before its bright body would
 * come within 4px of the meta row. Above the logo nothing lies under it in reach: the full swell.
 */
export function swellCap(scene: SaberScene, full = 0.42): number {
  if (scene.placement !== "under" || scene.metaTop === null) return full;
  const allowed = scene.metaTop - scene.y - META_CLEARANCE;
  const cap = allowed / (scene.glow * GLOW_BODY_HALF) - 1 - REST_SWELL;
  return Math.min(full, Math.max(0, cap));
}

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

/** The face in the backdrop (params.faceX/Y, shares of the image) in layer space, for the image shown. */
function measureFace(section: HTMLElement, origin: DOMRect, params: SaberParams): Circle | null {
  for (const img of Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]"))) {
    const r = img.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || img.naturalWidth === 0) continue;
    const box: Rect = { left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height };
    const fit = getComputedStyle(img).objectFit;
    if (fit === "fill" || fit === "") {
      return { x: box.left + params.faceX * box.width, y: box.top + params.faceY * box.height, r: params.faceR * box.width };
    }
    const pos = objectPosition(img);
    const k = fit === "contain" ? Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight) : Math.max(box.width / img.naturalWidth, box.height / img.naturalHeight);
    const w = img.naturalWidth * k;
    const hh = img.naturalHeight * k;
    return {
      x: box.left + (box.width - w) * pos.x + params.faceX * w,
      y: box.top + (box.height - hh) * pos.y + params.faceY * hh,
      r: params.faceR * w,
    };
  }
  return null;
}

/** The logo's image element, if the hero shows one. */
export function findLogoImage(section: HTMLElement): HTMLImageElement | null {
  const img = section.querySelector("[data-testid='hero-logo'] img");
  return img instanceof HTMLImageElement ? img : null;
}

/** Measures the hero. Reads layout: call on resize and while content streams in, never per frame. */
export function measureSaberScene(layer: HTMLElement, section: HTMLElement, params: SaberParams): SaberScene {
  const origin = layer.getBoundingClientRect();
  const width = Math.max(1, origin.width);
  const height = Math.max(1, origin.height);
  const phone = window.innerWidth < PHONE_WIDTH;
  const toLayer = (r: DOMRect): Rect => ({ left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height });

  let heroH = height;
  if (!phone) {
    const pic = section.querySelector<HTMLImageElement>("img[data-hero-backdrop]");
    const r = pic?.getBoundingClientRect();
    if (r && r.height > 120) heroH = r.bottom - origin.top;
  }

  let logo: Rect | null = null;
  let metaTop: number | null = null;
  const img = findLogoImage(section);
  const wrap = img?.closest("[data-testid='hero-logo']");
  if (img && img.naturalWidth > 0) {
    const box = img.getBoundingClientRect();
    if (box.width > 4 && box.height > 4) {
      logo = containedRect(toLayer(box), { w: img.naturalWidth, h: img.naturalHeight }, objectPosition(img));
    }
  }
  if (logo && wrap) {
    // The meta row: the first visible thing below the logo, across the saber's span.
    const bottom = logo.top + logo.height;
    const spanL = logo.left - 4;
    const spanR = logo.left + Math.max(logo.width, width * 0.42);
    let block: Element | null = wrap.parentElement;
    let min = Infinity;
    while (block && block !== section && !block.nextElementSibling) block = block.parentElement;
    // Decorations can overflow their box (a badge's sweeping shine): what shows is the box
    // clipped by every ancestor that hides its overflow.
    const clips = new Map<Element, boolean>();
    const clipsOverflow = (el: Element) => {
      let v = clips.get(el);
      if (v === undefined) {
        const o = getComputedStyle(el).overflow;
        v = o !== "visible" && o !== "";
        clips.set(el, v);
      }
      return v;
    };
    for (let sib = block?.nextElementSibling ?? null; sib; sib = sib.nextElementSibling) {
      const els = [sib, ...Array.from(sib.querySelectorAll("*")).slice(0, 240)];
      for (const el of els) {
        if (layer.contains(el) || el.closest("[aria-hidden='true']")) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        let top = r.top;
        let bot = r.bottom;
        for (let a = el.parentElement; a && a !== sib.parentElement; a = a.parentElement) {
          if (!clipsOverflow(a)) continue;
          const ar = a.getBoundingClientRect();
          top = Math.max(top, ar.top);
          bot = Math.min(bot, ar.bottom);
        }
        if (bot - top < 2) continue;
        const lt = top - origin.top;
        const left = r.left - origin.left;
        if (lt < bottom - 2 || left > spanR || left + r.width < spanL) continue;
        min = Math.min(min, lt);
      }
    }
    if (Number.isFinite(min)) metaTop = min;
  }
  return saberScene(width, height, phone, params, logo, metaTop, heroH, measureFace(section, origin, params));
}
