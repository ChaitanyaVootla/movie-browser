/**
 * The feather's world, measured from the hero's DOM in layer space (CSS px
 * relative to the feather's layer): where it may roam, where the ground is,
 * where it lands, and the face in the backdrop to keep clear of.
 */

import type { Box, Circle, FeatherScene } from "./physics";
import type { FeatherParams } from "./params";

export const PHONE_WIDTH = 768;
/** Desktop navbar height (DESIGN.md: exactly 64px). */
const NAVBAR = 64;

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Where image point (u, v) (shares of the image) lands inside its <img> box, for fill / cover / contain. */
export function imagePoint(
  box: Rect,
  natural: { w: number; h: number },
  fit: string,
  focal: { x: number; y: number },
  u: number,
  v: number
): { x: number; y: number; scale: number } {
  if (fit === "fill" || natural.w <= 0 || natural.h <= 0) {
    return { x: box.left + u * box.width, y: box.top + v * box.height, scale: box.width / Math.max(1, natural.w) };
  }
  const s =
    fit === "contain"
      ? Math.min(box.width / natural.w, box.height / natural.h)
      : Math.max(box.width / natural.w, box.height / natural.h);
  const w = natural.w * s;
  const h = natural.h * s;
  return { x: box.left + (box.width - w) * focal.x + u * w, y: box.top + (box.height - h) * focal.y + v * h, scale: s };
}

/** Pure: the scene for a hero of this size (and, when known, its picture box and the face in it). */
export function featherScene(
  width: number,
  height: number,
  phone: boolean,
  params: FeatherParams,
  face: Circle | null,
  picture: Rect | null = null
): FeatherScene {
  const length = Math.round(Math.min(phone ? 76 : 112, Math.max(phone ? 50 : 64, height * (phone ? 0.14 : 0.165))) * params.size);
  if (phone) {
    const top = 20 + length * 0.5;
    // The phone's text block is centred and busy: the feather keeps to the
    // picture's sky and lands on the floor of the still, left of the bench.
    const floor = picture && picture.height > 80 ? picture.top + picture.height * 0.84 : height - Math.max(14, length * 0.22);
    const groundY = Math.max(top + 60, Math.min(height - 14, floor));
    const swingMin = 0.24 * width;
    const swingMax = 0.32 * width;
    const inset = swingMax * 0.45;
    return {
      width,
      height,
      roam: { left: 0.06 * width + inset, top, width: Math.max(10, 0.88 * width - 2 * inset), height: groundY - top },
      groundY,
      // The text block is centred on a phone: land to its left.
      landX: Math.min(width * 0.16, width * params.landX),
      face,
      length,
      swingMin,
      swingMax,
      fall: Math.min(22, Math.max(14, (groundY - top) * 0.11)),
    };
  }
  const top = NAVBAR + 18 + length * 0.5;
  // On the pale floor of the still, above the hero's dark bottom fade.
  const groundY = height - Math.max(24, height * 0.075);
  const swingMin = 0.12 * width;
  const swingMax = 0.18 * width;
  const left = 0.05 * width + swingMax * 0.35;
  const right = 0.5 * width;
  return {
    width,
    height,
    roam: { left, top, width: Math.max(10, right - left), height: groundY - top },
    groundY,
    landX: width * params.landX,
    face,
    length,
    swingMin,
    swingMax,
    fall: Math.min(34, Math.max(18, height * 0.045)),
  };
}

/**
 * The title column as one box: the logo plus the meta and controls under it
 * (everything in the hero's left part, on a phone the centred block).
 */
function titleColumn(section: HTMLElement, skip: Element, origin: DOMRect, width: number): Box[] {
  let l = Infinity;
  let t = Infinity;
  let r = -Infinity;
  let b = -Infinity;
  const take = (el: Element) => {
    if (skip.contains(el) || el.closest("[aria-hidden='true'], [data-title-fx], [data-title-stage]")) return;
    const rc = el.getBoundingClientRect();
    if (rc.width < 2 || rc.height < 2) return;
    const left = rc.left - origin.left;
    if (left > width * 0.45) return;
    l = Math.min(l, left);
    t = Math.min(t, rc.top - origin.top);
    r = Math.max(r, left + rc.width);
    b = Math.max(b, rc.top - origin.top + rc.height);
  };
  const logo = section.querySelector("[data-testid='hero-logo'] img") ?? section.querySelector("[data-testid='hero-logo']");
  if (logo) take(logo);
  for (const el of Array.from(section.querySelectorAll("h1, a, button, [role='button']"))) take(el);
  return Number.isFinite(l) ? [{ left: l, top: t, width: r - l, height: b - t }] : [];
}

function parseFocal(img: HTMLImageElement): { x: number; y: number } {
  const m = img.style.objectPosition.match(/(-?[\d.]+)%\s+(-?[\d.]+)%/);
  return m ? { x: Number(m[1]) / 100, y: Number(m[2]) / 100 } : { x: 0.5, y: 0.5 };
}

/** Measures the hero. Reads layout: call on resize and while content streams in, never per frame. */
export function measureFeatherScene(layer: HTMLElement, section: HTMLElement, params: FeatherParams): FeatherScene {
  const origin = layer.getBoundingClientRect();
  const width = Math.max(1, origin.width);
  const height = Math.max(1, origin.height);
  const phone = window.innerWidth < PHONE_WIDTH;
  let face: Circle | null = null;
  let picture: Rect | null = null;
  for (const img of Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]"))) {
    const r = img.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || img.naturalWidth === 0) continue;
    const p = imagePoint(
      { left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height },
      { w: img.naturalWidth, h: img.naturalHeight },
      getComputedStyle(img).objectFit,
      parseFocal(img),
      params.faceX,
      params.faceY
    );
    face = { x: p.x, y: p.y, r: params.faceR * Math.max(width, 600) };
    picture = { left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height };
    break;
  }
  return { ...featherScene(width, height, phone, params, face, picture), keepOut: phone ? [] : titleColumn(section, layer, origin, width) };
}
