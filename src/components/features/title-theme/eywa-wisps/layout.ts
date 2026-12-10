/**
 * Where the woodsprites live: the whole empty hero. Each starts at a home spot
 * (spread out, mixed depths) and then swims freely from goal to goal anywhere
 * in the roam area, keeping apart from the others. Goals are never on the logo,
 * the meta row or the buttons, and never on the face (right of 0.66 w on
 * desktop; the picture's right half on a phone); a sprite that drifts onto one
 * is steered off it (`pushOff`). Canvas space: CSS px from the hero's top left.
 * Pure: the controller measures the boxes.
 */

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
  /** 0.55 (far: small, dim) .. 1 (near). */
  depth: number;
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
  /** How far a sprite's filaments reach from its seed, px (the biggest one). */
  reach: number;
}

export const PHONE_WIDTH = 768;

/**
 * Desktop homes as shares of the hero (x, y) and a depth, in the order they are
 * used: a smaller `count` takes the first ones, so the depths stay mixed.
 */
const DESK_HOMES: readonly (readonly [number, number, number])[] = [
  [0.52, 0.6, 1],
  [0.15, 0.23, 0.84],
  [0.6, 0.25, 0.74],
  [0.29, 0.86, 0.88],
  [0.38, 0.22, 0.62],
  [0.47, 0.88, 0.68],
];
/** Phones: in the picture's dark left, and beside the logo (never by the buttons). */
const PHONE_HOMES: readonly (readonly [number, number, number])[] = [
  [0.2, 0.22, 1],
  [0.86, 0.5, 0.8],
  [0.12, 0.5, 0.7],
];

function inflate(b: Box, m: number): Box {
  return { left: b.left - m, top: b.top - m, width: b.width + 2 * m, height: b.height + 2 * m };
}

export function inBox(b: Box, x: number, y: number): boolean {
  return x >= b.left && x <= b.left + b.width && y >= b.top && y <= b.top + b.height;
}

/**
 * `reach`: how far the biggest sprite's filaments spread from its seed (px);
 * every margin grows with it, so a bigger `size` never lets a bell settle over
 * the title, the text or the face.
 */
export function roamMapFor(boxes: HeroBoxes, reach = 0): RoamMap | null {
  const { width: w, height: h, logo, rest, image } = boxes;
  if (w < 120 || h < 120) return null;
  const phone = w < PHONE_WIDTH;
  const avoid: Box[] = [];
  if (logo) avoid.push(inflate(logo, phone ? 6 + reach * 0.4 : 14 + reach * 0.75));
  if (rest) avoid.push(inflate(rest, phone ? 6 + reach * 0.35 : 12 + reach * 0.6));
  if (phone && image) {
    // The face fills the picture's right half on a phone: keep to its dark left.
    // The whole bell (not just its seed) stays off the face: the phone's bells are big.
    const faceLeft = image.left + image.width * 0.5 - reach * 0.85;
    avoid.push({ left: faceLeft, top: image.top, width: image.left + image.width - faceLeft, height: image.height });
  }
  return {
    width: w,
    height: h,
    phone,
    x0: phone ? 10 + reach * 0.5 : 24 + reach * 0.6,
    // Desktop: the fountain rises above its seed; keep it under the 64px navbar.
    y0: phone ? 16 + reach * 0.6 : 64 + reach * 0.9,
    // Desktop: the face starts at 0.66 w; the whole bell stays left of it.
    x1: phone ? w - 10 - reach * 0.5 : w * 0.66 - reach * 0.7,
    // A phone: the bigger bells stay above the meta row and the buttons (the
    // picture's dark left and beside the logo), never down by the Watch row.
    y1: phone && rest ? Math.max(16 + reach * 0.6 + 40, rest.top - reach * 0.45) : h - (phone ? 14 : 20) - reach * 0.3,
    avoid,
    reach,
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

/** Does the straight way from a to b cross the title, the text or a face? */
export function wayBlocked(map: RoamMap, a: Point, b: Point): boolean {
  const n = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 24));
  for (let i = 1; i < n; i++) {
    const u = i / n;
    if (inAvoid(map, a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u)) return true;
  }
  return false;
}

/** Home spots for `count` sprites (phones: at most 2). Moved off the text if a home lands on it. */
export function homesFor(map: RoamMap, count: number): Home[] {
  const table = map.phone ? PHONE_HOMES : DESK_HOMES;
  const n = Math.min(count, table.length);
  const homes: Home[] = [];
  for (let i = 0; i < n; i++) {
    const [fx, fy, depth] = table[i];
    let x = Math.min(map.x1, Math.max(map.x0, fx * map.width));
    let y = Math.min(map.y1, Math.max(map.y0, fy * map.height));
    if (!isFree(map, x, y)) {
      // Step outward on a spiral until free.
      for (let k = 1; k < 60; k++) {
        const a = k * 2.4;
        const r = k * map.width * 0.012;
        const nx = x + Math.cos(a) * r;
        const ny = y + Math.sin(a) * r;
        if (isFree(map, nx, ny)) {
          x = nx;
          y = ny;
          break;
        }
      }
    }
    homes.push({ x, y, depth });
  }
  return homes;
}

/**
 * The next place to swim to: anywhere free in the hero, a fair way off, with a
 * clear way there, and apart from where the others are and are going. Falls
 * back to `home` (always free).
 */
export function pickGoal(
  map: RoamMap,
  from: Point,
  home: Point,
  others: readonly Point[],
  random: () => number
): Point {
  const w = map.width;
  const apart = map.phone ? w * 0.28 : w * 0.17;
  const far = map.phone ? w * 0.7 : w * 0.42;
  const near = map.phone ? w * 0.12 : w * 0.1;
  for (let i = 0; i < 32; i++) {
    const p = { x: map.x0 + random() * (map.x1 - map.x0), y: map.y0 + random() * (map.y1 - map.y0) };
    if (!isFree(map, p.x, p.y)) continue;
    const d = Math.hypot(p.x - from.x, p.y - from.y);
    // Later tries are less choosy.
    if (i < 24 && (d < near || d > far)) continue;
    if (i < 28 && wayBlocked(map, from, p)) continue;
    if (i < 20 && others.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < apart)) continue;
    return p;
  }
  return { x: home.x, y: home.y };
}

/**
 * Steering off the title, the text, a face and the edges: adds to `out` a push
 * (about unit length deep inside) pointing the shortest way out. Zero in the
 * open.
 */
export function pushOff(map: RoamMap, x: number, y: number, out: Point) {
  const soft = Math.max(30, map.reach * 0.6);
  for (const b of map.avoid) {
    const l = x - (b.left - soft);
    const r = b.left + b.width + soft - x;
    const t = y - (b.top - soft);
    const bt = b.top + b.height + soft - y;
    if (l <= 0 || r <= 0 || t <= 0 || bt <= 0) continue;
    const m = Math.min(l, r, t, bt);
    const k = Math.min(1.4, m / soft);
    if (m === l) out.x -= k;
    else if (m === r) out.x += k;
    else if (m === t) out.y -= k;
    else out.y += k;
  }
  // The edges push from a little inside, so a glide never carries a bell over the face or the navbar.
  if (x < map.x0 + soft) out.x += Math.min(1.6, (map.x0 + soft - x) / soft);
  if (x > map.x1 - soft) out.x -= Math.min(1.6, (x - map.x1 + soft) / soft);
  if (y < map.y0 + soft) out.y += Math.min(1.6, (map.y0 + soft - y) / soft);
  if (y > map.y1 - soft) out.y -= Math.min(1.6, (y - map.y1 + soft) / soft);
}

/** The nearest spot to (x, y) that is not on the title, the text or a face. */
export function nearestFree(map: RoamMap, x: number, y: number): Point {
  const p = { x: Math.min(map.x1, Math.max(map.x0, x)), y: Math.min(map.y1, Math.max(map.y0, y)) };
  for (let pass = 0; pass < 3; pass++) {
    const b = map.avoid.find((box) => inBox(box, p.x, p.y));
    if (!b) break;
    const l = p.x - b.left;
    const r = b.left + b.width - p.x;
    const t = p.y - b.top;
    const bt = b.top + b.height - p.y;
    const m = Math.min(l, r, t, bt);
    if (m === t) p.y = b.top - 1;
    else if (m === bt) p.y = b.top + b.height + 1;
    else if (m === l) p.x = b.left - 1;
    else p.x = b.left + b.width + 1;
  }
  return p;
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
