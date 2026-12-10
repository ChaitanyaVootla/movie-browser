/**
 * Where things are in the hero, measured from the DOM in canvas space (CSS px
 * relative to the sand canvas): the logo box, and the patch of empty sand the
 * worm may breach in without passing over text, badges or buttons.
 */

import type { Box } from "./logo-sand";

export const PHONE_WIDTH = 768;

export interface WormRegion extends Box {
  /** 1: the worm travels left to right. */
  direction: 1 | -1;
  /**
   * The sand floor under the patch (canvas x): the patch and a little more
   * either side, so there is sand for the worm to run in under and to throw.
   */
  floor: { left: number; width: number };
  /** Fractions of the floor's width that get a sand drift along the bottom. */
  drifts: readonly (readonly [number, number])[];
}

/** Floor before the worm's way out of the sand, and past its way back in (desktop), px. */
const FLOOR_LEAD = 84;
const FLOOR_TAIL = 110;

export function relativeBox(rect: DOMRect, origin: DOMRect): Box {
  return {
    left: rect.left - origin.left,
    top: rect.top - origin.top,
    width: rect.width,
    height: rect.height,
  };
}

/**
 * The right edge and top of everything readable in the content column except
 * the logo: text runs (measured as text, not as their possibly full-width block)
 * and controls. Null when nothing is there yet (content still streaming).
 */
function contentExtent(
  container: HTMLElement,
  skip: readonly Element[],
  origin: DOMRect
): { right: number; top: number } | null {
  let right = -Infinity;
  let top = Infinity;
  const take = (rect: DOMRect) => {
    if (rect.width < 1 || rect.height < 1) return;
    right = Math.max(right, rect.right - origin.left);
    top = Math.min(top, rect.top - origin.top);
  };
  const skipped = (node: Node) => skip.some((el) => el.contains(node));

  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim() || skipped(node)) continue;
    range.selectNodeContents(node);
    for (const rect of Array.from(range.getClientRects())) take(rect);
  }
  for (const el of Array.from(container.querySelectorAll("a, button, img, svg, [role]"))) {
    if (skipped(el)) continue;
    take(el.getBoundingClientRect());
  }
  return Number.isFinite(right) ? { right, top } : null;
}

/** The visible backdrop picture's left edge (desktop), canvas space. */
function pictureLeft(hero: Element, origin: DOMRect): { left: number; width: number } | null {
  for (const img of Array.from(
    hero.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")
  )) {
    const rect = img.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0)
      return { left: rect.left - origin.left, width: rect.width };
  }
  return null;
}

/**
 * A phone (owner, Dec 10 2026: "not visible on phone"): the worm's patch is the
 * picture's own desert, above the logo. The canvas's top is the picture's top
 * on a phone (title-skin.module.css `.dune`), so the 16:9 picture is
 * [0, canvasW * 9/16]. The sand line sits low in the picture, a little above the
 * logo; a low drift runs along it the whole width; the worm rises out of it and
 * arcs across the sky of the still, never down into the logo or the buttons.
 */
export function phoneWormRegion(canvasW: number, logo: Box): WormRegion {
  const picture = (canvasW * 9) / 16;
  const sand = Math.min(Math.round(picture * 0.84), Math.round(logo.top - 6));
  const height = Math.round(Math.min(190, Math.max(120, sand * 0.92)));
  return {
    left: 0,
    top: Math.round(sand - height * 0.9),
    width: canvasW,
    height,
    direction: 1,
    floor: { left: 0, width: canvasW },
    drifts: [[0, 1]],
  };
}

/**
 * Desktop: low in the dark band between the content column and the picture,
 * under the logo. Phones: the picture's desert above the logo (`phoneWormRegion`).
 */
export function wormRegion(
  canvasW: number,
  canvasH: number,
  logo: Box,
  container: HTMLElement,
  hero: Element,
  skip: readonly Element[],
  origin: DOMRect
): WormRegion | null {
  if (window.innerWidth < PHONE_WIDTH) return phoneWormRegion(canvasW, logo);

  const extent = contentExtent(container, skip, origin);
  // The floor starts a little clear of the content; the patch starts further in.
  const floorLeft = (extent ? Math.max(extent.right, logo.left + 120) : logo.left + 260) + 12;
  const left = floorLeft + FLOOR_LEAD;
  const bottom = canvasH - 2;
  const picture = pictureLeft(hero, origin);
  // The picture fades in from its left edge; stay over the faded part.
  const pictureEdge = picture ? picture.left + picture.width * 0.16 : canvasW * 0.45;
  const right = Math.min(canvasW - 24, left + 640, Math.max(left + 300, pictureEdge));
  // The worm's size and arc scale with the patch height (sand-worm.ts: radius
  // 0.07 H, crest at 0.4 H). The patch may reach up beside the logo as long as
  // the crest, the body and the mouth stay clear of its bottom edge.
  const clear = logo.top + logo.height + 24;
  const height = Math.min(300, (bottom - clear) / 0.72);
  const width = right - left;
  if (width < 260 || height < 120) return null;
  const floorRight = Math.min(canvasW - 8, right + FLOOR_TAIL);
  return {
    left,
    top: bottom - height,
    width,
    height,
    direction: 1,
    floor: { left: Math.round(floorLeft), width: Math.round(floorRight - floorLeft) },
    drifts: [[0, 1]],
  };
}
