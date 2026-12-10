/**
 * The raven's world in layer space: how big it is, and the letter tops it
 * can stand on (from the logo's real pixels when they can be read, else
 * evenly along the top of the logo's box).
 */

import { NAVBAR_PX, PHONE_WIDTH, heroLogoElement, relRect } from "../kit/hero-dom";
import { logoInkBox } from "../kit/logo-pixels";
import type { Rect } from "../kit/geometry";
import type { Pt } from "./flight";
import type { RavenParams } from "./params";

export interface RavenScene {
  width: number;
  height: number;
  phone: boolean;
  /** One body length, px. */
  unit: number;
  /** The highest the feet may fly (room for the wings above it). */
  top: number;
  /** Where the logo's letters are drawn; null without a logo. */
  ink: Rect | null;
  /** The shown logo <img>, when the logo is an image. */
  logoImg: HTMLImageElement | null;
}

/** Pure: one body length for a hero of this size. */
export function ravenUnit(height: number, phone: boolean, size: number): number {
  const base = phone ? Math.min(48, Math.max(40, height * 0.1)) : Math.min(74, Math.max(50, height * 0.13));
  return Math.round(base * size);
}

/**
 * Pure: perches (feet points, layer px) from the per-column letter tops of the
 * logo drawn at `ink` (one column per px of its width). A perch is the middle
 * of a level stretch of letter top at least a foot wide (a serif, a bar, the
 * crown of a round letter), with nothing much taller right beside it. Perches
 * are kept at least 0.9 body lengths apart.
 */
export function perchesFromTops(tops: Float32Array, ink: Rect, unit: number): Pt[] {
  const n = tops.length;
  if (n < 4) return [];
  const scale = ink.width / n;
  const half = Math.max(2, Math.round((unit * 0.1) / scale));
  const level = (unit * 0.07) / scale;
  const side = Math.max(half + 1, Math.round((unit * 0.3) / scale));
  const wall = (unit * 0.22) / scale;
  const far = Math.round((unit * 0.6) / scale);
  const tall = (unit * 0.5) / scale;
  const ok = new Uint8Array(n);
  for (let x = half; x < n - half; x++) {
    const y = tops[x];
    if (!Number.isFinite(y)) continue;
    let good = true;
    for (let k = x - half; k <= x + half && good; k++) if (!(Math.abs(tops[k] - y) <= level)) good = false;
    for (let k = Math.max(0, x - side); k <= Math.min(n - 1, x + side) && good; k++) if (tops[k] < y - wall) good = false;
    // Not at the foot of a tall letter either (it would stand in front of it).
    for (let k = Math.max(0, x - far); k <= Math.min(n - 1, x + far) && good; k++) if (tops[k] < y - tall) good = false;
    if (good) ok[x] = 1;
  }
  const apart = (unit * 0.9) / scale;
  const out: Pt[] = [];
  let lastX = -Infinity;
  for (let x = 0; x < n; x++) {
    if (!ok[x]) continue;
    let end = x;
    while (end + 1 < n && ok[end + 1]) end++;
    // One perch in the middle of a short run; a long run (a bar) takes one every `apart`.
    const count = Math.max(1, Math.floor((end - x) / apart) + 1);
    for (let i = 0; i < count; i++) {
      const cx = Math.round(x + ((end - x) * (i + 0.5)) / count);
      if (cx - lastX < apart) continue;
      lastX = cx;
      out.push({ x: ink.left + (cx + 0.5) * scale, y: ink.top + tops[cx] * scale });
    }
    x = end;
  }
  return out;
}

/** Pure: perches along the top of a box (no readable pixels). */
export function fallbackPerches(box: Rect, unit: number): Pt[] {
  const n = Math.max(2, Math.min(4, Math.floor(box.width / (unit * 1.7))));
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) out.push({ x: box.left + box.width * ((i + 0.5) / n), y: box.top + 1 });
  return out;
}

/** Pure: the perch nearest to x, optionally skipping those within `minDist` of `avoid`. */
export function nearestPerch(perches: readonly Pt[], x: number, avoid?: Pt, minDist = 0): number {
  let best = -1;
  let bestD = Infinity;
  perches.forEach((p, i) => {
    if (avoid && Math.hypot(p.x - avoid.x, p.y - avoid.y) < minDist) return;
    const d = Math.abs(p.x - x);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

/** Measures the hero. Reads layout: call on resize and while content streams in, never per frame. */
export function measureRavenScene(layer: HTMLElement, section: HTMLElement, params: RavenParams): RavenScene {
  const origin = layer.getBoundingClientRect();
  const width = Math.max(1, origin.width);
  const height = Math.max(1, origin.height);
  const phone = window.innerWidth < PHONE_WIDTH;
  const el = heroLogoElement(section);
  const r = el?.getBoundingClientRect();
  const box = r && r.width > 8 && r.height > 8 ? relRect(r, origin) : null;
  const img = el instanceof HTMLImageElement && el.naturalWidth > 0 ? el : null;
  const unit = ravenUnit(height, phone, params.size);
  return {
    width,
    height,
    phone,
    unit,
    // The wings may pass behind the navbar for a moment: the hero has little room above its logo.
    top: (phone ? 0 : NAVBAR_PX * 0.25) + unit * 1.3,
    ink: box ? (img ? logoInkBox(img, box) : box) : null,
    logoImg: img,
  };
}
