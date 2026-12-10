/**
 * Where the compass lies: in the seam just right of the logo on desktop (at
 * about 0.43 w, 0.32 h, never under the navbar, never on the logo), and at the
 * right end of the title block on a phone. Also where the thing it wants is
 * (the Black Pearl in the still). Positions are CSS px in the layer's space.
 */

import { compassBounds, compassGeometry, type CompassGeometry } from "./geometry";
import type { CompassParams } from "./params";

export const PHONE_WIDTH = 768;
const NAVBAR = 64;

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface CompassScene {
  width: number;
  height: number;
  phone: boolean;
  geometry: CompassGeometry;
  /** Footprint centre of the box (the anchor every layer hangs from). */
  x: number;
  y: number;
  /** The box's hit area for a click or tap (layer space). */
  hit: Rect;
  /** The point in the picture it likes to find (the ship), or null. */
  want: { x: number; y: number } | null;
}

/** Pure: the compass for a hero of this size, its logo, its picture box and the wanted point. */
export function compassScene(
  width: number,
  height: number,
  phone: boolean,
  params: CompassParams,
  logo: Rect | null,
  picture: Rect | null,
  want: { x: number; y: number } | null
): CompassScene {
  let W: number;
  let x: number;
  let y: number;
  if (phone) {
    const picH = picture && picture.height > 60 ? picture.height : width * 0.5625;
    W = Math.round(Math.min(72, Math.max(50, picH * 0.22)) * params.size);
    const g = compassGeometry(W);
    const b = compassBounds(g);
    x = width - 14 - b.right;
    const below = logo ? logo.top + logo.height + 8 : picH + 20;
    y = below - b.top;
    return finish(width, height, phone, g, x, y, want);
  }
  W = Math.round(Math.min(128, Math.max(70, height * 0.17)) * params.size);
  const g = compassGeometry(W);
  const b = compassBounds(g);
  x = width * 0.43;
  if (logo) x = Math.max(x, logo.left + logo.width + 18 - b.left + W * 0.12);
  x = Math.min(x, width * 0.5);
  y = Math.max(height * 0.32, NAVBAR + 26 - b.top);
  return finish(width, height, phone, g, x, y, want);
}

function finish(
  width: number,
  height: number,
  phone: boolean,
  geometry: CompassGeometry,
  x: number,
  y: number,
  want: { x: number; y: number } | null
): CompassScene {
  const b = compassBounds(geometry, 0);
  const pad = geometry.W * 0.12;
  return {
    width,
    height,
    phone,
    geometry,
    x,
    y,
    hit: { left: x + b.left - pad, top: y + b.top - pad - geometry.W * 0.35, width: b.right - b.left + pad * 2, height: b.bottom - b.top + pad * 2 + geometry.W * 0.35 },
    want,
  };
}

/** Where image point (u, v) lands inside its <img> box, for fill / cover / contain. */
export function imagePoint(
  box: Rect,
  natural: { w: number; h: number },
  fit: string,
  focal: { x: number; y: number },
  u: number,
  v: number
): { x: number; y: number } {
  if (fit === "fill" || natural.w <= 0 || natural.h <= 0) return { x: box.left + u * box.width, y: box.top + v * box.height };
  const s =
    fit === "contain" ? Math.min(box.width / natural.w, box.height / natural.h) : Math.max(box.width / natural.w, box.height / natural.h);
  const w = natural.w * s;
  const h = natural.h * s;
  return { x: box.left + (box.width - w) * focal.x + u * w, y: box.top + (box.height - h) * focal.y + v * h };
}

function parseFocal(img: HTMLImageElement): { x: number; y: number } {
  const m = img.style.objectPosition.match(/(-?[\d.]+)%\s+(-?[\d.]+)%/);
  return m ? { x: Number(m[1]) / 100, y: Number(m[2]) / 100 } : { x: 0.5, y: 0.5 };
}

/** Measures the hero. Reads layout: call on resize and while content streams in, never per frame. */
export function measureCompassScene(layer: HTMLElement, section: HTMLElement, params: CompassParams): CompassScene {
  const origin = layer.getBoundingClientRect();
  const width = Math.max(1, origin.width);
  const height = Math.max(1, origin.height);
  const phone = window.innerWidth < PHONE_WIDTH;
  const toRect = (r: DOMRect): Rect => ({ left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height });
  const logoEl = section.querySelector("[data-testid='hero-logo'] img") ?? section.querySelector("[data-testid='hero-logo']");
  const lr = logoEl?.getBoundingClientRect();
  const logo = lr && lr.width > 2 && lr.height > 2 ? toRect(lr) : null;
  let picture: Rect | null = null;
  let want: { x: number; y: number } | null = null;
  for (const img of Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]"))) {
    const r = img.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || img.naturalWidth === 0) continue;
    picture = toRect(r);
    want = imagePoint(picture, { w: img.naturalWidth, h: img.naturalHeight }, getComputedStyle(img).objectFit, parseFocal(img), params.wantX, params.wantY);
    break;
  }
  return compassScene(width, height, phone, params, logo, picture, want);
}
