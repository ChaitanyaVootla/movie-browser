/**
 * Measures the hero for the woodsprites: the layer's size and page position,
 * and the boxes they must not linger on (logo, text column, backdrop picture).
 * Called on layout changes only, never per frame.
 */

import type { Box, HeroBoxes } from "./layout";

export interface HeroMeasure {
  width: number;
  height: number;
  /** The layer's page position (CSS px). */
  originX: number;
  originY: number;
  boxes: HeroBoxes;
}

function relBox(el: Element | null | undefined, origin: DOMRect): Box | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return null;
  return { left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height };
}

/** Text runs and controls in the hero's column, except the logo: their union. */
function restBox(column: Element | null, logo: Element | null, origin: DOMRect): Box | null {
  if (!column) return null;
  let l = Infinity;
  let t = Infinity;
  let r = -Infinity;
  let b = -Infinity;
  const take = (rect: DOMRect) => {
    if (rect.width < 1 || rect.height < 1) return;
    l = Math.min(l, rect.left);
    t = Math.min(t, rect.top);
    r = Math.max(r, rect.right);
    b = Math.max(b, rect.bottom);
  };
  const walker = document.createTreeWalker(column, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim() || logo?.contains(node)) continue;
    range.selectNodeContents(node);
    for (const rect of Array.from(range.getClientRects())) take(rect);
  }
  for (const el of Array.from(column.querySelectorAll("a, button, img, svg"))) {
    if (logo?.contains(el)) continue;
    take(el.getBoundingClientRect());
  }
  if (!Number.isFinite(l)) return null;
  return { left: l - origin.left, top: t - origin.top, width: r - l, height: b - t };
}

export function measureHero(layer: HTMLElement, hero: Element): HeroMeasure {
  const rect = layer.getBoundingClientRect();
  const logoEl = hero.querySelector('[data-testid="hero-logo"]');
  const logoImg = logoEl?.querySelector("img");
  const logo = relBox(logoImg && logoImg.getBoundingClientRect().width > 0 ? logoImg : logoEl, rect);
  const column = logoEl?.parentElement?.parentElement ?? null;
  const image =
    Array.from(hero.querySelectorAll("img[data-hero-backdrop]"))
      .map((img) => relBox(img, rect))
      .find((b) => b !== null) ?? null;
  return {
    width: Math.round(rect.width),
    height: Math.round(rect.height),
    originX: rect.left + window.scrollX,
    originY: rect.top + window.scrollY,
    boxes: {
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      logo,
      rest: restBox(column, logoEl, rect),
      image,
    },
  };
}
