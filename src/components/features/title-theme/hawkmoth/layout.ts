/**
 * The moth's world in layer space: how big it is, and the letter tops it can
 * rest on (from the logo's real pixels when they can be read, else evenly
 * along the top of the logo's box).
 */

import { NAVBAR_PX, PHONE_WIDTH, heroLogoElement, relRect } from "../kit/hero-dom";
import { logoInkBox, perchPoints } from "../kit/logo-pixels";
import { clamp, type Point, type Rect } from "../kit/geometry";
import type { HawkmothParams } from "./params";

export interface MothScene {
  width: number;
  height: number;
  phone: boolean;
  /** One body length, px. */
  U: number;
  /** The highest its body may fly. */
  top: number;
  /** Where the logo's letters are drawn; null without a logo. */
  ink: Rect | null;
  logoImg: HTMLImageElement | null;
}

/** Pure: one body length for a hero of this size. */
export function mothUnit(height: number, phone: boolean, size: number): number {
  return Math.round((phone ? clamp(height * 0.1, 42, 50) : clamp(height * 0.125, 56, 70)) * size);
}

/**
 * Pure: resting places (layer px) from the per-column letter tops of the logo
 * drawn at `ink`: the high points of the letters, at least 1.1 bodies apart.
 */
export function perchesFromTops(tops: Float32Array, ink: Rect, U: number): Point[] {
  const n = tops.length;
  if (n < 8) return [];
  const scale = ink.width / n;
  const pts = perchPoints(tops, { reach: Math.max(3, Math.round((U * 0.12) / scale)), apart: Math.max(8, Math.round((U * 1.1) / scale)) });
  return pts.map((p) => ({ x: ink.left + (p.x + 0.5) * scale, y: ink.top + p.y * scale }));
}

/** Pure: resting places along the top of a box (no readable pixels). */
export function fallbackPerches(box: Rect, U: number): Point[] {
  const n = clamp(Math.floor(box.width / (U * 1.6)), 2, 5);
  const out: Point[] = [];
  for (let i = 0; i < n; i++) out.push({ x: box.left + box.width * ((i + 0.5) / n), y: box.top + 1 });
  return out;
}

/** Pure: the perch nearest to (x, y) that is at least `minDist` from `avoid`; -1 when none. */
export function nearestPerch(perches: readonly Point[], x: number, y: number, avoid?: Point, minDist = 0): number {
  let best = -1;
  let bestD = Infinity;
  perches.forEach((p, i) => {
    if (avoid && Math.hypot(p.x - avoid.x, p.y - avoid.y) < minDist) return;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

/** Pure: a perch to flee to: not the current one, as far from the threat as the logo allows (`pick` 0..1 chooses among the far half). */
export function fleePerch(perches: readonly Point[], current: number, threat: Point, pick: number): number {
  const order = perches
    .map((p, i) => ({ i, d: Math.hypot(p.x - threat.x, p.y - threat.y) }))
    .filter((e) => e.i !== current)
    .sort((a, b) => b.d - a.d);
  if (!order.length) return -1;
  const far = order.slice(0, Math.max(1, Math.ceil(order.length / 2)));
  return far[Math.min(far.length - 1, Math.floor(pick * far.length))].i;
}

/** Measures the hero. Reads layout: call on resize and while content streams in, never per frame. */
export function measureMothScene(layer: HTMLElement, section: HTMLElement, params: HawkmothParams): MothScene {
  const origin = layer.getBoundingClientRect();
  const width = Math.max(1, origin.width);
  const height = Math.max(1, origin.height);
  const phone = window.innerWidth < PHONE_WIDTH;
  const el = heroLogoElement(section);
  const r = el?.getBoundingClientRect();
  const box = r && r.width > 8 && r.height > 8 ? relRect(r, origin) : null;
  const img = el instanceof HTMLImageElement && el.naturalWidth > 0 ? el : null;
  const U = mothUnit(height, phone, params.size);
  const ink = box ? (img ? logoInkBox(img, box) : box) : null;
  // On a phone the picture (and a face) is right above the logo: it keeps low there.
  const top = Math.max((phone ? 6 : NAVBAR_PX * 0.5) + U * 0.9, ink ? ink.top - U * (phone ? 1.5 : 4) : 0);
  return { width, height, phone, U, top, ink, logoImg: img };
}
