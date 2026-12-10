/**
 * The roost in layer space: how long a hanging bat is, and the undersides of
 * the logo's letters they hang from (from the logo's real pixels when they
 * can be read, else evenly along the foot of the logo's box).
 */

import { PHONE_WIDTH, heroLogoElement, relRect } from "../kit/hero-dom";
import { letterTops, logoInkBox, perchPoints } from "../kit/logo-pixels";
import { clamp, type Point, type Rect } from "../kit/geometry";
import type { BatsParams } from "./params";

export interface BatsScene {
  width: number;
  height: number;
  phone: boolean;
  /** A hanging bat's length, feet to ear tips, px (the most it may be; `fitRoosts` can shorten it). */
  L: number;
  /** Things under the logo a bat must not hang over (badges, lines of text). */
  under: Rect[];
  /** How many hang. */
  count: number;
  /** Where the logo's letters are drawn; null without a logo. */
  ink: Rect | null;
  logoImg: HTMLImageElement | null;
}

/** Pure: the length a hanging bat would like to be for a hero of this size. */
export function batLength(height: number, phone: boolean, size: number): number {
  return Math.round((phone ? clamp(height * 0.1, 38, 46) : clamp(height * 0.1, 48, 58)) * size);
}

/** Pure: how far a bat at roost `p` can hang before it meets something under the logo (Infinity = nothing there). */
export function roomAt(p: Point, L: number, under: readonly Rect[]): number {
  let room = Infinity;
  for (const r of under) {
    if (r.left > p.x + L * 0.26 || r.left + r.width < p.x - L * 0.26) continue;
    room = Math.min(room, r.top - p.y - 2);
  }
  return room;
}

/**
 * Pure: the roosts a bat of length L fits under, at most `count` (thinned so they bunch as
 * bats do; `rnd` picks which stay), and the length to draw them at. If fewer than three
 * fit at full length, the bats shrink to the room the three best places have (never under `min`).
 */
export function fitRoosts(all: readonly Point[], L: number, count: number, under: readonly Rect[], rnd: () => number, min = 24): { roosts: Point[]; L: number } {
  const rooms = all.map((p) => ({ p, room: roomAt(p, L, under) }));
  let len = L;
  let ok = rooms.filter((e) => e.room >= len * 1.06);
  if (ok.length < Math.min(3, all.length)) {
    const best = [...rooms].sort((a, b) => b.room - a.room);
    len = Math.max(min, Math.min(L, Math.floor(best[Math.min(2, best.length - 1)].room / 1.06)));
    ok = rooms.filter((e) => e.room >= len * 1.06);
  }
  const roosts = ok.map((e) => e.p);
  while (roosts.length > count) roosts.splice(Math.min(roosts.length - 1, Math.floor(rnd() * roosts.length)), 1);
  return { roosts, L: len };
}

/**
 * Pure: per column, the y of the lowest ink of the letters (the underside a
 * bat can hold), from an alpha map of w x h; -Infinity where a column has none.
 */
export function letterBottoms(alpha: ArrayLike<number>, w: number, h: number, depth = 4): Float32Array {
  // The same scan as the tops, on the picture turned upside down.
  const flipped = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) flipped[y * w + x] = alpha[(h - 1 - y) * w + x];
  const tops = letterTops(flipped, w, h, { depth });
  const out = new Float32Array(w);
  for (let x = 0; x < w; x++) out[x] = Number.isFinite(tops[x]) ? h - tops[x] : -Infinity;
  return out;
}

/**
 * Pure: roosts (the points feet hold, layer px) from the letters' undersides:
 * the low points of the letters, at least `apart` bat lengths from each other,
 * every one of them (`fitRoosts` chooses among them).
 */
export function roostsFromBottoms(bottoms: Float32Array, ink: Rect, L: number, apart = 0.5): Point[] {
  const n = bottoms.length;
  if (n < 8) return [];
  const scale = ink.width / n;
  // perchPoints finds high points: hand it the undersides negated.
  const neg = new Float32Array(n);
  for (let x = 0; x < n; x++) neg[x] = Number.isFinite(bottoms[x]) ? -bottoms[x] : Infinity;
  const pts = perchPoints(neg, { reach: Math.max(2, Math.round((L * 0.07) / scale)), apart: Math.max(4, Math.round((L * apart) / scale)) });
  return pts.map((p) => ({ x: ink.left + (p.x + 0.5) * scale, y: ink.top + -p.y * scale }));
}

/** Pure: roosts along the foot of a box (no readable pixels). */
export function fallbackRoosts(box: Rect, count: number): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < count; i++) out.push({ x: box.left + box.width * ((i + 0.5) / count), y: box.top + box.height });
  return out;
}

/**
 * What lies under the logo's letters in the title column (badges, lines of text, buttons),
 * as boxes in layer space. Reads layout: call from a measure step.
 */
function thingsUnder(section: HTMLElement, layer: Element, origin: DOMRect, ink: Rect, reach: number): Rect[] {
  const foot = ink.top + ink.height;
  const out: Rect[] = [];
  for (const el of Array.from(section.querySelectorAll("h1, h2, p, span, a, button, [role='button']"))) {
    if (layer.contains(el) || el.closest("[aria-hidden='true'], [data-title-fx], [data-testid='hero-logo']")) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    const box = relRect(r, origin);
    if (box.top < foot + 2 || box.top > foot + reach) continue;
    out.push(box);
  }
  return out;
}

/** Measures the hero. Reads layout: call on resize and while content streams in, never per frame. */
export function measureBatsScene(layer: HTMLElement, section: HTMLElement, params: BatsParams): BatsScene {
  const origin = layer.getBoundingClientRect();
  const width = Math.max(1, origin.width);
  const height = Math.max(1, origin.height);
  const phone = window.innerWidth < PHONE_WIDTH;
  const el = heroLogoElement(section);
  const r = el?.getBoundingClientRect();
  const box = r && r.width > 8 && r.height > 8 ? relRect(r, origin) : null;
  const img = el instanceof HTMLImageElement && el.naturalWidth > 0 ? el : null;
  const ink = box ? (img ? logoInkBox(img, box) : box) : null;
  const L = batLength(height, phone, params.size);
  return { width, height, phone, L, under: ink ? thingsUnder(section, layer, origin, ink, L * 1.4) : [], count: phone ? Math.max(3, params.count - 3) : params.count, ink, logoImg: img };
}
