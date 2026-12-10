/**
 * Reading the hero from the DOM: the section, the logo, the backdrop picture
 * (and a face in it), the title column, the real controls, the page's rules
 * (frame-time governor, reduced motion) and dev switches.
 *
 * EVERYTHING here that measures reads layout. Call it from a measure step
 * (ResizeObserver, `watchHeroLayout`), never per frame or per pointer event:
 * a per-frame read of layout (even `window.scrollY` on this page) forces a
 * layout and showed up as several % of main-thread time in the prop reports.
 */

import { imagePoint, parseFocal, type Circle, type Point, type Rect } from "./geometry";

/** Below this window width a prop uses its phone layout (the `md` breakpoint). */
export const PHONE_WIDTH = 768;
/** The desktop navbar's height (DESIGN.md: exactly 64px). Phones have no top navbar. */
export const NAVBAR_PX = 64;

/** What counts as a control the visitor meant to use: a click on one is never the prop's. */
export const INTERACTIVE_SELECTOR =
  "a, button, input, select, textarea, label, summary, [role='button'], [role='link'], [role='tab'], [contenteditable='true']";
/** The hero's real buttons (Trailer, Watch, Watchlist...). */
export const CONTROL_SELECTOR = "a, button, [role='button'], [data-title-cta]";

export function isPhone(): boolean {
  return window.innerWidth < PHONE_WIDTH;
}

/** True when the event target is (inside) a control: leave the click to it. */
export function isInteractiveTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(INTERACTIVE_SELECTOR) !== null;
}

/** The frame-time governor's level (0..3) from `data-fx-quality` on the title's <article>, else <html>. */
export function readFxQuality(article: HTMLElement | null): number {
  const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** The URL's query in development (for `?<prop>=off`, `?<prop>Seed=N` switches); null in production. */
export function devQuery(): URLSearchParams | null {
  return process.env.NODE_ENV !== "production" ? new URLSearchParams(window.location.search) : null;
}

/** The parts a prop layer hangs from: its hero <section> and the title's <article>. */
export function heroOf(layer: HTMLElement): { section: HTMLElement; article: HTMLElement | null } | null {
  const section = layer.closest("section");
  if (!(section instanceof HTMLElement)) return null;
  return { section, article: layer.closest<HTMLElement>("[data-title-theme]") };
}

/** A DOMRect relative to an origin rect (layer space). */
export function relRect(r: DOMRect, origin: DOMRect): Rect {
  return { left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height };
}

/** The layer's top-left in page coordinates (client + scroll). Reads layout. */
export function pageOrigin(layer: HTMLElement): Point {
  const r = layer.getBoundingClientRect();
  return { x: r.left + window.scrollX, y: r.top + window.scrollY };
}

/** The logo element the hero shows: its <img> when it has one, else the logo box (a text title). */
export function heroLogoElement(section: ParentNode): Element | null {
  return section.querySelector("[data-testid='hero-logo'] img") ?? section.querySelector("[data-testid='hero-logo']");
}

/** The logo's box in layer space; null when absent or smaller than `min` px. */
export function measureLogo(section: ParentNode, origin: DOMRect, min = 2): Rect | null {
  const r = heroLogoElement(section)?.getBoundingClientRect();
  return r && r.width > min && r.height > min ? relRect(r, origin) : null;
}

export interface Backdrop {
  img: HTMLImageElement;
  /** The <img> box in layer space. */
  rect: Rect;
  natural: { w: number; h: number };
  fit: string;
  focal: Point;
}

/** The hero's backdrop picture (the first loaded `img[data-hero-backdrop]`). Reads layout + computed style. */
export function measureBackdrop(section: ParentNode, origin: DOMRect): Backdrop | null {
  for (const img of Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]"))) {
    const r = img.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || img.naturalWidth === 0) continue;
    return {
      img,
      rect: relRect(r, origin),
      natural: { w: img.naturalWidth, h: img.naturalHeight },
      fit: getComputedStyle(img).objectFit,
      focal: parseFocal(img.style.objectPosition),
    };
  }
  return null;
}

/** Where picture point (u, v) (shares of the image, as authored in params) is on screen. */
export function backdropPoint(b: Backdrop, u: number, v: number): { x: number; y: number; scale: number } {
  return imagePoint(b.rect, b.natural, b.fit, b.focal, u, v);
}

/**
 * A face in the picture as a keep-out circle: (u, v) authored as image shares,
 * radius `rShare` of the hero's width (never less than of 600px, so phones keep a margin).
 */
export function faceKeepOut(b: Backdrop, u: number, v: number, rShare: number, heroWidth: number): Circle {
  const p = backdropPoint(b, u, v);
  return { x: p.x, y: p.y, r: rShare * Math.max(heroWidth, 600) };
}

/**
 * The title column as one box (layer space): the logo plus the headings, links
 * and buttons in the hero's left part (`maxLeftShare` of the width). Skips the
 * prop's own layer, anything aria-hidden, and the effect layers.
 */
export function titleColumnBox(section: HTMLElement, skip: Element, origin: DOMRect, width: number, maxLeftShare = 0.45): Rect | null {
  let l = Infinity;
  let t = Infinity;
  let r = -Infinity;
  let b = -Infinity;
  const take = (el: Element) => {
    if (skip.contains(el) || el.closest("[aria-hidden='true'], [data-title-fx], [data-title-stage]")) return;
    const rc = el.getBoundingClientRect();
    if (rc.width < 2 || rc.height < 2) return;
    const left = rc.left - origin.left;
    if (left > width * maxLeftShare) return;
    l = Math.min(l, left);
    t = Math.min(t, rc.top - origin.top);
    r = Math.max(r, left + rc.width);
    b = Math.max(b, rc.top - origin.top + rc.height);
  };
  const logo = heroLogoElement(section);
  if (logo) take(logo);
  for (const el of Array.from(section.querySelectorAll("h1, a, button, [role='button']"))) take(el);
  return Number.isFinite(l) ? { left: l, top: t, width: r - l, height: b - t } : null;
}

export interface HeroControl extends Rect {
  el: HTMLElement;
  /** Its visible text or aria-label, trimmed. */
  label: string;
}

/**
 * The real controls on or just under the hero (Trailer, Watch, Watchlist...), in
 * layer space, for props that aim at them or keep off them. `scope` is usually the
 * title's <article> (the action row sits under the section). Nav and aria-hidden
 * parts and the prop's own layer are skipped; so are boxes outside the size limits.
 */
export function heroControls(
  scope: ParentNode,
  layer: Element,
  origin: DOMRect,
  { minSize = 12, maxWidth = 320, maxHeight = 64 }: { minSize?: number; maxWidth?: number; maxHeight?: number } = {}
): HeroControl[] {
  const out: HeroControl[] = [];
  for (const el of Array.from(scope.querySelectorAll<HTMLElement>(CONTROL_SELECTOR))) {
    if (layer.contains(el) || el.closest("[aria-hidden='true'], nav, header")) continue;
    const r = el.getBoundingClientRect();
    if (r.width < minSize || r.height < minSize || r.width > maxWidth || r.height > maxHeight) continue;
    out.push({ ...relRect(r, origin), el, label: (el.textContent?.trim() || el.getAttribute("aria-label") || "").trim() });
  }
  return out;
}

/**
 * Calls `measure` whenever the hero's layout may have changed: on resize of the
 * section, while its content streams in (700 / 2000 / 4500 ms), and when a
 * backdrop image loads. Returns the cleanup. Does not call `measure` itself.
 */
export function watchHeroLayout(section: HTMLElement, measure: () => void): () => void {
  const ro = new ResizeObserver(() => measure());
  ro.observe(section);
  const timers = [700, 2000, 4500].map((ms) => window.setTimeout(measure, ms));
  const imgs = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]"));
  imgs.forEach((img) => img.addEventListener("load", measure));
  return () => {
    ro.disconnect();
    timers.forEach((t) => window.clearTimeout(t));
    imgs.forEach((img) => img.removeEventListener("load", measure));
  };
}
