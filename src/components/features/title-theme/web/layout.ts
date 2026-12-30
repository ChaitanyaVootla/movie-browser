/**
 * The web's world in layer space (CSS px relative to the prop's layer): where
 * the letters' tops are (from the logo's real pixels when readable), the nav
 * items and the mask to keep clear of, the strands strung at load, where a
 * click may shoot a new line, and the canvas's extent. `webScene` and
 * `planShot` are pure; `measureWebScene` reads the DOM through the kit.
 */

import { clamp, inflateRect, type Circle, type Point, type Rect } from "../kit/geometry";
import { faceKeepOut, measureBackdrop, NAVBAR_PX, PHONE_WIDTH, relRect } from "../kit/hero-dom";
import type { WebParams } from "./params";

export { PHONE_WIDTH };

/** One end of a strand: a letter's top (by index into `scene.letters`) or a fixed point (shares of the hero). */
export type AnchorRef = { kind: "letter"; i: number } | { kind: "point"; u: number; v: number };

export interface StrandPlan {
  /** The outer end (an edge of the hero, or the glass where a click stuck it). */
  a: AnchorRef;
  /** The letter end. */
  b: AnchorRef;
  /** Sag as a share of the span. */
  sag: number;
}

export interface WebScene {
  width: number;
  height: number;
  phone: boolean;
  /** Perch points on the first line of letters, left to right (layer space). */
  letters: Point[];
  /** The letters' ink box (layer space), or the logo box when unreadable. */
  logo: Rect | null;
  /** Nav items to keep clear of (inflated). */
  nav: Rect[];
  face: Circle | null;
  /** Where a click or tap may shoot a line. */
  zone: Rect;
  /** The canvas's extent in layer space. */
  canvas: Rect;
  /** The strands strung at load. */
  plan: StrandPlan[];
  /** Line width, px. */
  lineWidth: number;
}

export interface WebSceneInput {
  width: number;
  height: number;
  phone: boolean;
  /** The letters' ink box (or the logo box), layer space. */
  logo: Rect | null;
  /** Perch points on the letter tops (layer space), when the logo's pixels were readable. */
  perch: Point[] | null;
  /** A dip between two letters (the hyphen): its two shoulders, when found. */
  gap: [Point, Point] | null;
  nav: Rect[];
  face: Circle | null;
  params: WebParams;
}

/** Where an anchor is in layer space. */
export function anchorPoint(scene: Pick<WebScene, "width" | "height" | "letters">, ref: AnchorRef): Point | null {
  if (ref.kind === "point") return { x: ref.u * scene.width, y: ref.v * scene.height };
  return scene.letters[ref.i] ?? null;
}

/** The segment p-q crosses (or touches) the rectangle. */
export function segmentHitsRect(p: Point, q: Point, rc: Rect): boolean {
  const steps = Math.max(2, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 4));
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const x = p.x + (q.x - p.x) * t;
    const y = p.y + (q.y - p.y) * t;
    if (x >= rc.left && x <= rc.left + rc.width && y >= rc.top && y <= rc.top + rc.height) return true;
  }
  return false;
}

/** The segment p-q passes within the circle. */
export function segmentHitsCircle(p: Point, q: Point, c: Circle): boolean {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? clamp(((c.x - p.x) * dx + (c.y - p.y) * dy) / len2, 0, 1) : 0;
  return Math.hypot(p.x + dx * t - c.x, p.y + dy * t - c.y) < c.r;
}

function segmentClear(p: Point, q: Point, nav: readonly Rect[], face: Circle | null): boolean {
  if (face && segmentHitsCircle(p, q, face)) return false;
  return !nav.some((rc) => segmentHitsRect(p, q, rc));
}

/** Letter tops spread over the logo box when its pixels cannot be read (a tainted copy, a text title). */
export function fallbackLetters(logo: Rect, lineShare = 0.06): Point[] {
  const out: Point[] = [];
  for (let k = 0; k <= 10; k++) out.push({ x: logo.left + logo.width * (0.03 + 0.094 * k), y: logo.top + logo.height * lineShare });
  return out;
}

/** The letter whose x is nearest to `share` of the logo's width. */
function letterNear(letters: readonly Point[], logo: Rect, share: number, taken: ReadonlySet<number>): number {
  const x = logo.left + logo.width * share;
  let best = -1;
  let bestD = Infinity;
  letters.forEach((p, i) => {
    const d = Math.abs(p.x - x);
    if (!taken.has(i) && d < bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}

/** Pure: the scene for a hero of this size. */
export function webScene(input: WebSceneInput): WebScene {
  const { width, height, phone, logo, nav, face, params } = input;
  const letters = logo ? (input.perch && input.perch.length >= 4 ? [...input.perch] : fallbackLetters(logo)) : [];
  // A phone's lines are thicker than its share of the screen: a 1.6px strand vanished on the busy picture.
  const lineWidth = (phone ? 2.4 : 2) * params.width;
  const navOut = nav.map((rc) => inflateRect(rc, 10));
  const plan: StrandPlan[] = [];
  const empty = { width, height, phone, letters, logo, nav: navOut, face, plan, lineWidth };
  if (!logo || letters.length === 0) {
    return { ...empty, zone: { left: 0, top: 0, width: 0, height: 0 }, canvas: { left: 0, top: 0, width: 1, height: 1 } };
  }
  const taken = new Set<number>();
  const pt = (x: number, y: number): AnchorRef => ({ kind: "point", u: x / width, v: y / height });
  const tryAdd = (share: number, outer: Point, sag: number): boolean => {
    const i = letterNear(letters, logo, share, taken);
    if (i < 0) return false;
    if (!segmentClear(letters[i], outer, navOut, face)) return false;
    taken.add(i);
    plan.push({ a: pt(outer.x, outer.y), b: { kind: "letter", i }, sag });
    return true;
  };

  let zone: Rect;
  let canvas: Rect;
  const logoBottom = logo.top + logo.height;
  if (phone) {
    // Three strands from the logo's top to the picture's top-left, clear of the mask.
    tryAdd(0.03, { x: 0, y: Math.max(20, logo.top * 0.62) }, params.sag);
    tryAdd(0.17, { x: 0, y: Math.max(12, logo.top * 0.2) }, params.sag);
    tryAdd(0.33, { x: Math.min(width * 0.2, logo.left + logo.width * 0.02), y: 0 }, params.sag * 0.9);
    // A phone's picture is small and busy (owner, Dec 10 2026: "not visible on
    // phone"): two more lines to the right edge frame the logo from both sides
    // and the hyphen's tie. With the face on that side they go under it and up past it; dropped if neither is clear.
    if (params.strands >= 4 && !tryAdd(0.97, { x: width, y: Math.max(16, logo.top * 0.42) }, params.sag)) tryAdd(0.97, { x: width, y: logo.top * 0.84 }, params.sag);
    if (params.strands >= 5 && !tryAdd(0.8, { x: width, y: Math.max(8, logo.top * 0.08) }, params.sag * 0.9) && face) tryAdd(0.8, { x: face.x - face.r - 12, y: 0 }, params.sag * 0.6);
    if (params.strands >= 5 && input.gap) {
      const [l, r] = input.gap;
      const li = letters.push(l) - 1;
      const ri = letters.push(r) - 1;
      plan.push({ a: { kind: "letter", i: li }, b: { kind: "letter", i: ri }, sag: 0.2 });
    }
    zone = { left: 0, top: 0, width, height: Math.max(20, logoBottom) };
    canvas = { left: 0, top: 0, width, height: Math.min(height, logoBottom + 40) };
  } else {
    // Right of the last nav item on the left (Spotlight), where a line up to the top edge crosses nothing.
    const leftNav = nav.filter((rc) => rc.left < logo.left + logo.width + 120);
    const navRight = leftNav.length ? Math.max(...leftNav.map((rc) => rc.left + rc.width)) : logo.left + logo.width * 0.75;
    const sky = Math.max(NAVBAR_PX + 6, logo.top - 70);
    const plans: [number, Point, number][] = [
      [0.03, { x: 0, y: Math.min(logo.top - 50, sky + 70) }, params.sag],
      [0.2, { x: 0, y: NAVBAR_PX + 12 }, params.sag * 1.1],
      [0.62, { x: navRight + 50, y: 0 }, params.sag * 0.9],
      [0.86, { x: navRight + 150, y: 0 }, params.sag],
    ];
    const edgeCount = params.strands >= 5 ? 4 : params.strands;
    for (const [share, outer, sag] of plans.slice(0, edgeCount)) tryAdd(share, outer, sag);
    // The fifth ties two letters across the dip between them (the hyphen).
    if (params.strands >= 5 && input.gap) {
      const [l, r] = input.gap;
      const li = letters.push(l) - 1;
      const ri = letters.push(r) - 1;
      plan.push({ a: { kind: "letter", i: li }, b: { kind: "letter", i: ri }, sag: 0.2 });
    }
    const faceLeft = face ? face.x - face.r - 24 : width;
    const right = clamp(Math.min(width * 0.45, faceLeft), logo.left + logo.width * 0.5, width);
    zone = { left: 0, top: NAVBAR_PX, width: right, height: Math.max(20, logoBottom + 24 - NAVBAR_PX) };
    canvas = { left: 0, top: 0, width: Math.min(width, Math.max(right, navRight + 190) + 40), height: Math.min(height, logoBottom + 70) };
  }
  return { ...empty, zone, canvas, plan };
}

export interface ShotPlan {
  /** Where the line comes in from and sticks (an edge of the hero). */
  tail: Point;
  /** The click: where the line's free end flies to. */
  head: Point;
  /** The letter its free end then swings down to. */
  letter: number;
  /** Swing the free end clockwise (screen) round the tail; null = straight across (no clear arc). */
  clockwise: boolean | null;
}

const SWING_SAMPLES = 12;

/** The free end's path round the pivot, from `start` to `end` (a polar lerp: a pendulum that shortens or lengthens). */
export function swingPoint(pivot: Point, start: Point, end: Point, t: number, clockwise: boolean | null): Point {
  if (clockwise === null) return { x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t };
  const a0 = Math.atan2(start.y - pivot.y, start.x - pivot.x);
  const a1 = Math.atan2(end.y - pivot.y, end.x - pivot.x);
  const turn = (((a1 - a0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  // clockwise on screen (y down) = increasing angle
  const d = clockwise ? turn : turn - 2 * Math.PI;
  const r0 = Math.hypot(start.x - pivot.x, start.y - pivot.y);
  const r1 = Math.hypot(end.x - pivot.x, end.y - pivot.y);
  const a = a0 + d * t;
  const r = r0 + (r1 - r0) * t;
  return { x: pivot.x + Math.cos(a) * r, y: pivot.y + Math.sin(a) * r };
}

function swingClear(scene: WebScene, pivot: Point, start: Point, end: Point, cw: boolean | null): boolean {
  for (let k = 1; k <= SWING_SAMPLES; k++) {
    const p = swingPoint(pivot, start, end, k / SWING_SAMPLES, cw);
    if (p.x < -2 || p.y < -2 || p.x > scene.canvas.left + scene.canvas.width || p.y > scene.canvas.top + scene.canvas.height) return false;
    if (!segmentClear(pivot, p, scene.nav, scene.face)) return false;
  }
  return true;
}

/**
 * Pure: a click at `head` (layer space) shoots a line in from the top edge (on
 * desktop also from just under the navbar, or the left edge) that sticks there;
 * its free end at the click then swings down like a pendulum to the nearest
 * letter. Null when the click is not on empty hero space or no clear line exists.
 */
export function planShot(scene: WebScene, head: Point): ShotPlan | null {
  const z = scene.zone;
  if (scene.letters.length === 0) return null;
  if (head.x < z.left || head.x > z.left + z.width || head.y < z.top || head.y > z.top + z.height) return null;
  if (scene.face && Math.hypot(head.x - scene.face.x, head.y - scene.face.y) < scene.face.r + 12) return null;
  if (scene.nav.some((rc) => segmentHitsRect(head, head, rc))) return null;
  const letters = scene.letters.map((p, i) => ({ i, d: Math.hypot(p.x - head.x, p.y - head.y) })).sort((a, b) => a.d - b.d);
  const lean = head.y * 0.3;
  const ks = [0, 1, -1, 2, -2, 3, 4];
  const tails: Point[] = [];
  for (const k of ks) tails.push({ x: head.x - lean + k * 40, y: 0 });
  // Desktop: from just under the navbar (it covers the hero's top edge), then from the left edge.
  if (!scene.phone) for (const k of ks) tails.push({ x: head.x - lean * 0.5 + k * 40, y: NAVBAR_PX + 2 });
  tails.push({ x: 0, y: Math.max(scene.phone ? 0 : NAVBAR_PX + 2, head.y - head.x * 1.2) });
  for (const { i } of letters.slice(0, 3)) {
    const letter = scene.letters[i];
    for (const tail of tails) {
      if (tail.x < 0 || tail.x > scene.width) continue;
      if (Math.hypot(tail.x - head.x, tail.y - head.y) < 24 || Math.hypot(tail.x - letter.x, tail.y - letter.y) < 40) continue;
      if (!segmentClear(tail, head, scene.nav, scene.face) || !segmentClear(tail, letter, scene.nav, scene.face)) continue;
      // The free end swings the shorter way round the tail if that is clear.
      const a0 = Math.atan2(head.y - tail.y, head.x - tail.x);
      const a1 = Math.atan2(letter.y - tail.y, letter.x - tail.x);
      const cwFirst = ((((a1 - a0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) <= Math.PI;
      for (const cw of [cwFirst, null] as const) {
        if (swingClear(scene, tail, head, letter, cw)) return { tail, head, letter: i, clockwise: cw };
      }
    }
  }
  return null;
}

/**
 * Finds the dip between two letters on the first line (the hyphen): a run of
 * columns whose ink starts well below the line's top at a steady depth (so the
 * slope of an A does not count). Returns the run's shoulder columns, or null.
 */
export function findGap(tops: ArrayLike<number>, lineTop: number, lineHeight: number, minW = 6, maxW = 0.25): [number, number] | null {
  const w = tops.length;
  const deep = lineTop + lineHeight * 0.28;
  const isDeep = (x: number) => !(Number.isFinite(tops[x]) && tops[x] < deep);
  let best: [number, number] | null = null;
  let x = Math.round(w * 0.2);
  while (x < w * 0.85) {
    if (!isDeep(x)) {
      x++;
      continue;
    }
    const start = x;
    while (x < w && isDeep(x)) x++;
    const run = x - start;
    // Steady: most of the run's inked columns start at one depth (the hyphen), not along a slope (an A, an R's leg).
    const depths: number[] = [];
    for (let k = start; k < x; k++) if (Number.isFinite(tops[k])) depths.push(tops[k]);
    depths.sort((a, b) => a - b);
    const mid = depths.length ? depths[Math.floor(depths.length / 2)] : NaN;
    const flat = depths.filter((d) => Math.abs(d - mid) < lineHeight * 0.08).length;
    const steady =
      depths.length >= minW && flat >= Math.max(minW, depths.length * 0.5) && mid > lineTop + lineHeight * 0.3 && mid < lineTop + lineHeight * 0.8;
    if (steady && start > 0 && x < w && run >= minW && run <= w * maxW && (!best || run > best[1] - best[0])) best = [start - 1, x];
  }
  return best;
}

/**
 * Measures the hero (reads layout: call on resize and while content streams in).
 * `logoPixels` is the analysed logo (perch points and gap in the image's own
 * pixels) once loaded; null until then.
 */
export function measureWebScene(
  layer: HTMLElement,
  section: HTMLElement,
  params: WebParams,
  logoPixels: { ink: (box: Rect) => Rect; perch: Point[]; gap: [Point, Point] | null; w: number; h: number } | null
): WebScene {
  const origin = layer.getBoundingClientRect();
  const width = Math.max(1, origin.width);
  const height = Math.max(1, origin.height);
  const phone = window.innerWidth < PHONE_WIDTH;
  const backdrop = measureBackdrop(section, origin);
  const face = backdrop ? faceKeepOut(backdrop, params.faceX, params.faceY, params.faceR, width) : null;
  const logoEl = section.querySelector("[data-testid='hero-logo'] img") ?? section.querySelector("[data-testid='hero-logo']");
  const lr = logoEl?.getBoundingClientRect();
  const box = lr && lr.width > 2 && lr.height > 2 ? relRect(lr, origin) : null;
  let logo: Rect | null = box;
  let perch: Point[] | null = null;
  let gap: [Point, Point] | null = null;
  if (box && logoPixels) {
    const ink = logoPixels.ink(box);
    const sx = ink.width / logoPixels.w;
    const sy = ink.height / logoPixels.h;
    const map = (p: Point): Point => ({ x: ink.left + p.x * sx, y: ink.top + p.y * sy });
    logo = ink;
    perch = logoPixels.perch.map(map);
    gap = logoPixels.gap ? [map(logoPixels.gap[0]), map(logoPixels.gap[1])] : null;
  }
  const nav: Rect[] = [];
  if (!phone) {
    for (const el of Array.from(document.querySelectorAll("header a, header button, nav a, nav button"))) {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.top > NAVBAR_PX) continue;
      nav.push(relRect(r, origin));
    }
  }
  return webScene({ width, height, phone, logo, perch, gap, nav, face, params });
}
