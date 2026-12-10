/**
 * Where Mjolnir stands, measured from the hero in layer space (CSS px relative
 * to the prop's layer): a flat spot on the top of the logo's letters near its
 * right end, clear of the faces in Thor's still, below the navbar; how big it
 * is; and the box it may fly in.
 *
 * `flatSpots` / `chooseStand` / `mjolnirScene` are pure and tested;
 * `measureMjolnirScene` is the thin DOM part (reads layout: call on resize and
 * while the hero streams in, never per frame).
 */

import { clamp, type Circle, type Point, type Rect } from "../kit/geometry";
import { backdropPoint, measureBackdrop, measureLogo, NAVBAR_PX, PHONE_WIDTH, titleColumnBox, type Backdrop } from "../kit/hero-dom";
import { hammerDims, type HammerDims } from "./shape";
import type { MjolnirParams } from "./params";

export { PHONE_WIDTH };

/**
 * The faces in the still (`/cgRtc2ifBS9UHa0GbSmwg1Blahe.jpg`), as shares of the
 * picture, radius as a share of the picture's drawn width: Thor, Loki,
 * Heimdall, Odin, Jane. Measured on the phone render (the picture shown whole).
 */
export const FACES: readonly { u: number; v: number; r: number }[] = [
  { u: 0.5, v: 0.33, r: 0.13 },
  { u: 0.29, v: 0.27, r: 0.08 },
  { u: 0.69, v: 0.24, r: 0.08 },
  { u: 0.35, v: 0.68, r: 0.09 },
  { u: 0.665, v: 0.68, r: 0.07 },
];

/** A flat run on the letters' tops: columns x0..x1 (layer space) whose top is within 2px of `y`. */
export interface FlatSpot {
  x0: number;
  x1: number;
  y: number;
}

/**
 * Pure: the flat runs on the letters' tops. `tops[i]` is the top of column i
 * (Infinity = no letter), the columns start at `left` (layer px, 1 column = 1 px)
 * and `top` is added to every y. Runs narrower than `minRun` are dropped.
 */
export function flatSpots(tops: ArrayLike<number>, left: number, top: number, minRun: number, tolerance = 2): FlatSpot[] {
  const out: FlatSpot[] = [];
  let start = -1;
  let lo = Infinity;
  let hi = -Infinity;
  const close = (end: number) => {
    if (start >= 0 && end - start + 1 >= minRun) out.push({ x0: left + start, x1: left + end, y: top + lo });
    start = -1;
    lo = Infinity;
    hi = -Infinity;
  };
  for (let i = 0; i < tops.length; i++) {
    const y = tops[i];
    if (!Number.isFinite(y)) {
      close(i - 1);
      continue;
    }
    if (start >= 0 && (Math.max(hi, y) - Math.min(lo, y) > tolerance)) close(i - 1);
    if (start < 0) start = i;
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  close(tops.length - 1);
  return out;
}

/** The hammer's box in layer space when its head stands with its centre at x on a top at y. */
export function hammerBox(d: HammerDims, cx: number, footY: number): Rect {
  const top = footY - d.headH - d.topD - d.handleLen;
  return { left: cx - d.headW / 2, top, width: d.headW + d.endD, height: footY - top };
}

/** How far a box reaches into the face circles (0 = clear). */
export function facePenetration(box: Rect, faces: readonly Circle[]): number {
  let worst = 0;
  for (const c of faces) {
    const nx = clamp(c.x, box.left, box.left + box.width);
    const ny = clamp(c.y, box.top, box.top + box.height);
    worst = Math.max(worst, c.r - Math.hypot(c.x - nx, c.y - ny));
  }
  return worst;
}

export interface Stand {
  /** The head's centre x and the letter top it stands on (layer px). */
  x: number;
  y: number;
  /** The flat run under it. */
  x0: number;
  x1: number;
  headW: number;
  /** How far it still reaches into a face (0 = clear). */
  penetration: number;
}

/**
 * Pure: where it stands. Every spot is tried with the head centred anywhere
 * over its run (a heavy thing stands over its support, never past it); the
 * clear placements are ranked right to left and `perch` picks among them
 * (1 = the rightmost). With none clear, the least bad, and on a phone the head
 * shrinks (to `minHeadW`) until it clears.
 */
export function chooseStand(
  spots: readonly FlatSpot[],
  headW: number,
  faces: readonly Circle[],
  ceiling: number,
  perch: number,
  minHeadW = headW,
  overhang = 0,
  maxRight = Infinity
): Stand | null {
  if (!spots.length) return null;
  for (let w = headW; w >= minHeadW - 0.5; w -= Math.max(2, headW * 0.06)) {
    const d = hammerDims(w);
    const options: Stand[] = [];
    for (const s of spots) {
      let best: Stand | null = null;
      // Slide right first: the rightmost clear centre over the middle of the run
      // (a heavy thing stands over its support; `overhang` lets it reach a little past on a phone).
      const run = s.x1 - s.x0;
      const lo = s.x0 + run * 0.25;
      // Never past the hero's right edge (the head and its bevelled end).
      const hi = Math.max(lo, Math.min(s.x1 - run * 0.25 + overhang * w, maxRight - w / 2 - d.endD));
      for (let k = 8; k >= 0; k--) {
        const x = lo + ((hi - lo) * k) / 8;
        const box = hammerBox(d, x, s.y);
        const pen = facePenetration(box, faces) + Math.max(0, ceiling - box.top);
        if (!best || pen < best.penetration - 0.5) best = { x, y: s.y, x0: s.x0, x1: s.x1, headW: w, penetration: pen };
        if (pen <= 0) break;
      }
      if (best) options.push(best);
    }
    const clear = options.filter((o) => o.penetration <= 0).sort((a, b) => b.x - a.x);
    if (clear.length) return clear[Math.round((1 - clamp(perch, 0, 1)) * (clear.length - 1))];
    if (w - Math.max(2, headW * 0.06) < minHeadW - 0.5) {
      return options.sort((a, b) => a.penetration - b.penetration || b.x - a.x)[0] ?? null;
    }
  }
  return null;
}

export interface MjolnirScene {
  width: number;
  height: number;
  phone: boolean;
  dims: HammerDims;
  /** The head's centre at rest (layer px) and the letter top under it. */
  rest: Point;
  footY: number;
  stand: Stand;
  /** Where the head's centre may fly (keeps the whole hammer in the hero, under the navbar). */
  fly: Rect;
  faces: Circle[];
  /** The logo's drawn letters (layer px), when known. */
  ink: Rect | null;
  /** The meta row and buttons under the logo: a call never sends it there. */
  keepOut: Rect[];
  /** The navbar's items (desktop): the handle never crosses them. */
  navItems: Rect[];
}

export interface SceneInput {
  width: number;
  height: number;
  phone: boolean;
  params: MjolnirParams;
  /** The logo's drawn letters box (layer px). */
  ink: Rect | null;
  /** The letters' tops per column of `ink` (1 px columns), when the logo could be read. */
  tops: ArrayLike<number> | null;
  faces: Circle[];
  /** The title column (logo, meta row, buttons), desktop. */
  column?: Rect | null;
  navItems?: Rect[];
}

/** Pure: the whole scene. */
export function mjolnirScene({ width, height, phone, params, ink, tops, faces, column = null, navItems = [] }: SceneInput): MjolnirScene {
  // Desktop: the head is 20% of the hero's height wide. Phone: 30% of the text block (the logo's
  // width; it was 26% and read small, owner Dec 10 2026).
  const base = phone ? clamp((ink?.width ?? width * 0.66) * 0.3, 56, 96) : clamp(height * 0.2, 64, 150);
  const headW = Math.round(base * params.size);
  const ceiling = phone ? 10 : NAVBAR_PX + 2;
  let spots: FlatSpot[] = [];
  // A phone's head may stand on a shorter run (it overhangs more; a serif R's flat top is ~22px).
  if (ink && tops) spots = flatSpots(tops, ink.left, ink.top, Math.max(6, headW * (phone ? 0.2 : 0.28)));
  if (!spots.length) {
    // No readable logo: the top of its box, towards its right end (or a point left of centre).
    spots = ink
      ? [{ x0: ink.left + ink.width * 0.8, x1: ink.left + ink.width * 0.92, y: ink.top }]
      : [{ x0: width * 0.26, x1: width * 0.3, y: height * 0.5 }];
  }
  const stand =
    // Desktop may shrink too (to 60%): with beta's tagline the logo sits higher, and at full size
    // the handle crossed the navbar, so it fled to the T and stood on the navbar's logo.
    chooseStand(spots, headW, faces, ceiling, params.perch, phone ? Math.max(56, headW * 0.8) : Math.max(64, headW * 0.6), phone ? 0.45 : 0, phone ? width - 4 : Infinity) ??
    { x: spots[0].x0, y: spots[0].y, x0: spots[0].x0, x1: spots[0].x1, headW, penetration: 0 };
  const dims = hammerDims(stand.headW);
  const reach = dims.headH / 2 + dims.topD + dims.handleLen;
  // On a phone the meta row and buttons fill the width under the logo: it flies only above them.
  const bottom = phone && ink ? Math.min(height - reach * 0.75, ink.top + ink.height * 0.4) : height - reach * 0.75;
  const fly: Rect = {
    left: reach * (phone ? 1 : 0.7),
    // In flight it is turned head first (near level), so on desktop its centre may come up to
    // 0.6 of its upright reach under the navbar; on a phone it keeps its whole reach in the layer.
    top: ceiling + reach * (phone ? 1 : 0.6),
    width: Math.max(1, width - reach * (phone ? 2 : 1.4)),
    height: Math.max(1, bottom - (ceiling + reach * (phone ? 1 : 0.6))),
  };
  const below = ink ? ink.top + ink.height : null;
  const keepOut: Rect[] =
    !phone && column && below !== null && column.top + column.height > below + 4
      ? [{ left: column.left, top: below + 4, width: column.width, height: column.top + column.height - below - 4 }]
      : [];
  return {
    width,
    height,
    phone,
    dims,
    // Sunk 1px into the letter's antialiased edge: it stands ON it, never a hair above.
    rest: { x: stand.x, y: stand.y - dims.headH / 2 + 1 },
    footY: stand.y,
    stand,
    fly,
    faces,
    ink,
    keepOut,
    navItems: phone ? [] : navItems,
  };
}

/** The faces of the still on screen, from the drawn backdrop. */
export function faceCircles(b: Backdrop): Circle[] {
  return FACES.map((f) => {
    const p = backdropPoint(b, f.u, f.v);
    return { x: p.x, y: p.y, r: f.r * b.natural.w * p.scale };
  });
}

/** Reads the hero (layout). `tops` come from the logo's pixels, read by the runner. */
export function measureMjolnirScene(
  layer: HTMLElement,
  section: HTMLElement,
  params: MjolnirParams,
  ink: Rect | null,
  tops: ArrayLike<number> | null
): { scene: MjolnirScene; hasBackdrop: boolean } {
  const origin = layer.getBoundingClientRect();
  const width = Math.max(1, origin.width);
  const height = Math.max(1, origin.height);
  const phone = window.innerWidth < PHONE_WIDTH;
  const backdrop = measureBackdrop(section, origin);
  const faces = backdrop ? faceCircles(backdrop) : [];
  const box = ink ?? measureLogo(section, origin);
  const column = phone ? null : titleColumnBox(section, layer, origin, width);
  const navItems = phone ? [] : measureNavItems(origin);
  return { scene: mjolnirScene({ width, height, phone, params, ink: box, tops: ink ? tops : null, faces, column, navItems }), hasBackdrop: !!backdrop };
}

/** The desktop navbar's items (links, buttons, inputs in its 64px band), in layer space. Reads layout. */
export function measureNavItems(origin: DOMRect): Rect[] {
  const out: Rect[] = [];
  for (const el of Array.from(document.querySelectorAll("header a, header button, header input, nav a, nav button, nav input"))) {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.top > NAVBAR_PX || r.bottom < 0) continue;
    out.push({ left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height });
  }
  return out;
}
