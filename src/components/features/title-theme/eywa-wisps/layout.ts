/**
 * Where the woodsprites live (art direction, Dec 9 2026): each has a loose
 * home patch (a circle about 14% of the hero's width across) spread over the
 * whole empty hero, and wanders it. Goals are never on the face (right of
 * 0.66 w on desktop; they may cross the dark cheek, never the eye) and never
 * on the logo, the meta row or the buttons (crossing them mid-stroke is
 * fine). Canvas space: CSS px from the hero's top left. Pure: the controller
 * measures the boxes.
 */

import type { DepthKind } from "./wisp";

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface HeroBoxes {
  width: number;
  height: number;
  /** The title logo (or text title). */
  logo: Box | null;
  /** Everything readable in the column except the logo (badges, Watch row). */
  rest: Box | null;
  /** The backdrop picture as shown. */
  image: Box | null;
}

export interface Point {
  x: number;
  y: number;
}

export interface Home extends Point {
  kind: DepthKind;
}

export interface RoamMap {
  width: number;
  height: number;
  phone: boolean;
  /** Goals stay inside this (the face is outside it on desktop). */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Not to rest on: logo, meta row and buttons, and (phones) the face. */
  avoid: Box[];
  /** Patch radius, px. */
  patch: number;
}

export const PHONE_WIDTH = 768;

/**
 * Desktop homes as shares of the hero (x, y), in the order they are used: a
 * smaller `count` takes the first ones, so the depths stay mixed.
 */
const DESK_HOMES: readonly (readonly [number, number, DepthKind])[] = [
  [0.5, 0.62, "near"],
  [0.12, 0.16, "mid"],
  [0.56, 0.12, "far"],
  [0.3, 0.82, "mid"],
  [0.4, 0.2, "mid"],
  [0.62, 0.42, "mid"],
];
/** Phones: one near and two mid, in the picture's dark left and around the title block. */
const PHONE_HOMES: readonly (readonly [number, number, DepthKind])[] = [
  [0.2, 0.2, "near"],
  [0.12, 0.64, "mid"],
  [0.88, 0.6, "mid"],
];

function inflate(b: Box, m: number): Box {
  return { left: b.left - m, top: b.top - m, width: b.width + 2 * m, height: b.height + 2 * m };
}

export function inBox(b: Box, x: number, y: number): boolean {
  return x >= b.left && x <= b.left + b.width && y >= b.top && y <= b.top + b.height;
}

/**
 * `reach`: how far the biggest umbrella spreads from its core (px, about half the near
 * bell); every margin grows with it, so a bigger `size` never lets a bell settle over the
 * title, the text or the face.
 */
export function roamMapFor(boxes: HeroBoxes, reach = 0): RoamMap | null {
  const { width: w, height: h, logo, rest, image } = boxes;
  if (w < 120 || h < 120) return null;
  const phone = w < PHONE_WIDTH;
  const avoid: Box[] = [];
  if (logo) avoid.push(inflate(logo, phone ? 8 + reach * 0.5 : 26 + reach * 1.1));
  if (rest) avoid.push(inflate(rest, phone ? 8 + reach * 0.4 : 16 + reach * 0.6));
  if (phone && image) {
    // The face fills the picture's right half on a phone: keep to its dark left.
    const faceLeft = image.left + image.width * 0.5 - reach * 0.7;
    avoid.push({ left: faceLeft, top: image.top, width: image.left + image.width - faceLeft, height: image.height });
  }
  return {
    width: w,
    height: h,
    phone,
    x0: phone ? 12 + reach * 0.5 : 30,
    // Desktop: the umbrella rises above its core; keep it under the 64px navbar.
    y0: phone ? 18 : 64 + reach * 0.9,
    // Desktop: the face starts at 0.66 w; the whole umbrella stays left of it.
    x1: phone ? w - 12 - reach * 0.5 : w * 0.66 - reach * 0.8,
    y1: h - (phone ? 16 : 24),
    avoid,
    patch: w * 0.07,
  };
}

export function inAvoid(map: RoamMap, x: number, y: number): boolean {
  return map.avoid.some((b) => inBox(b, x, y));
}

/** A spot a goal may be: inside the roam area, not on the title, text or face. */
export function isFree(map: RoamMap, x: number, y: number): boolean {
  if (x < map.x0 || x > map.x1 || y < map.y0 || y > map.y1) return false;
  return !inAvoid(map, x, y);
}

/** Home patches for `count` sprites (phones: at most 3). Moved off the text if a home lands on it. */
export function homesFor(map: RoamMap, count: number): Home[] {
  const table = map.phone ? PHONE_HOMES : DESK_HOMES;
  const n = Math.min(count, table.length);
  const homes: Home[] = [];
  for (let i = 0; i < n; i++) {
    const [fx, fy, kind] = table[i];
    let x = Math.min(map.x1, Math.max(map.x0, fx * map.width));
    let y = Math.min(map.y1, Math.max(map.y0, fy * map.height));
    if (!isFree(map, x, y)) {
      // Step outward on a spiral until free.
      for (let k = 1; k < 40; k++) {
        const a = k * 2.4;
        const r = k * map.patch * 0.25;
        const nx = x + Math.cos(a) * r;
        const ny = y + Math.sin(a) * r;
        if (isFree(map, nx, ny)) {
          x = nx;
          y = ny;
          break;
        }
      }
    }
    homes.push({ x, y, kind });
  }
  return homes;
}

/** A goal inside a home patch, not on the title or text (falls back to the home). */
export function goalInPatch(map: RoamMap, home: Point, random: () => number): Point {
  for (let i = 0; i < 12; i++) {
    const a = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * map.patch;
    const p = { x: home.x + Math.cos(a) * r, y: home.y + Math.sin(a) * r * 0.8 };
    if (isFree(map, p.x, p.y)) return p;
  }
  return { x: home.x, y: home.y };
}

/** Small deterministic PRNG: the same title starts the same way every visit. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
