/**
 * Where the Snitch may hover, measured from the hero's DOM in canvas space
 * (CSS px relative to the overlay canvas): a grid of spots that keep clear of
 * text, buttons and the logo, and of the subject of the backdrop (its focal
 * point), weighted toward the empty space beside the title.
 */

import type { Anchor, Box } from "./flight";
import type { Occluder } from "./draw";

export const PHONE_WIDTH = 768;

export interface HeroScene {
  width: number;
  height: number;
  anchors: Anchor[];
  logo: Box | null;
  occluder: Occluder | null;
  /** Key light in canvas space (x, y) and its height toward the viewer. */
  light: [number, number, number];
}

interface Circle {
  x: number;
  y: number;
  r: number;
}

/** Rects of every text run and control in `root`, minus `skip`, in canvas space. */
function obstacles(root: Element, skip: Element, origin: DOMRect): Box[] {
  const out: Box[] = [];
  const take = (r: DOMRect) => {
    if (r.width < 1 || r.height < 1) return;
    out.push({ left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height });
  };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim() || skip.contains(node)) continue;
    const parent = node.parentElement;
    if (parent && parent.closest("[aria-hidden='true'], .sr-only")) continue;
    range.selectNodeContents(node);
    for (const rect of Array.from(range.getClientRects())) take(rect);
  }
  for (const el of Array.from(root.querySelectorAll("a, button, [role='button'], input, select, svg, img:not([data-hero-backdrop])"))) {
    // Effect layers are decoration (aria-hidden), not content to keep clear of.
    if (skip.contains(el) || el.closest("[aria-hidden='true'], [data-title-fx], [data-title-stage]")) continue;
    take(el.getBoundingClientRect());
  }
  return out;
}

function inside(x: number, y: number, b: Box, pad: number): boolean {
  return x > b.left - pad && x < b.left + b.width + pad && y > b.top - pad && y < b.top + b.height + pad;
}

/** Distance from a point to a box (0 inside). */
export function boxDistance(x: number, y: number, b: Box): number {
  const dx = Math.max(b.left - x, 0, x - (b.left + b.width));
  const dy = Math.max(b.top - y, 0, y - (b.top + b.height));
  return Math.hypot(dx, dy);
}

/**
 * Pure: the hover grid for a hero of this size. Spots inside an obstacle
 * (padded), inside the subject's circle, under the desktop navbar or too close
 * to an edge are dropped; spots near the logo (but not on it) weigh more.
 */
export function anchorGrid(
  width: number,
  height: number,
  blocked: readonly Box[],
  subject: Circle | null,
  logo: Box | null,
  phone: boolean
): Anchor[] {
  const step = phone ? 26 : 36;
  const top = phone ? 28 : 92;
  const edge = phone ? 22 : 40;
  const pad = phone ? 16 : 26;
  const out: Anchor[] = [];
  for (let y = top; y <= height - edge; y += step) {
    for (let x = edge; x <= width - edge; x += step) {
      if (blocked.some((b) => inside(x, y, b, pad))) continue;
      if (subject && Math.hypot(x - subject.x, y - subject.y) < subject.r) continue;
      let weight = 1;
      if (logo) {
        const d = boxDistance(x, y, logo);
        // Clear of the letters by a wingspan.
        if (d < (phone ? 40 : 52)) continue;
        if (d < 260) weight += 2.5 * (1 - d / 260);
        // Phone: the whole hero is within 260px of the logo, so that pull is flat there;
        // it hovers mostly in the gutters beside the logo and just above it (not among the
        // ratings and the Watch row under it).
        if (phone && d < 110 && y <= logo.top + logo.height) weight += 8 * (1 - d / 110);
      }
      out.push({ x, y, weight });
    }
  }
  return out;
}

function parseFocal(img: HTMLImageElement): { x: number; y: number } {
  const m = img.style.objectPosition.match(/(-?[\d.]+)%\s+(-?[\d.]+)%/);
  return m ? { x: Number(m[1]) / 100, y: Number(m[2]) / 100 } : { x: 0.5, y: 0.35 };
}

/** The logo's drawn image inside its box (object-fit: contain, left-aligned). */
function logoContent(img: HTMLImageElement, origin: DOMRect): Occluder | null {
  const r = img.getBoundingClientRect();
  if (r.width < 4 || r.height < 4 || !img.complete || img.naturalWidth === 0) return null;
  const k = Math.min(r.width / img.naturalWidth, r.height / img.naturalHeight);
  const w = img.naturalWidth * k;
  const h = img.naturalHeight * k;
  return { img, x: r.left - origin.left, y: r.top - origin.top + (r.height - h) / 2, w, h };
}

/** Measures the hero. Reads layout: call it on resize and while content streams in, never per frame. */
export function measureHero(canvas: HTMLCanvasElement, section: HTMLElement, skip: Element): HeroScene {
  const origin = canvas.getBoundingClientRect();
  const width = origin.width;
  const height = origin.height;
  const phone = window.innerWidth < PHONE_WIDTH;

  const logoImg = section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
  const occluder = logoImg ? logoContent(logoImg, origin) : null;
  const logo: Box | null = occluder
    ? { left: occluder.x, top: occluder.y, width: occluder.w, height: occluder.h }
    : null;

  let subject: Circle | null = null;
  for (const img of Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]"))) {
    const r = img.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const f = parseFocal(img);
    subject = {
      x: r.left - origin.left + f.x * r.width,
      y: r.top - origin.top + f.y * r.height,
      r: (phone ? 0.2 : 0.15) * r.width,
    };
    break;
  }

  const blocked = obstacles(section, skip, origin);
  const anchors = anchorGrid(width, height, blocked, subject, logo, phone);
  const light: [number, number, number] = phone
    ? [width * 0.55, -height * 0.4, 420]
    : [width * 0.55, -height * 0.7, 640];
  return { width, height, anchors, logo, occluder, light };
}
