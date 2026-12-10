/**
 * Where each doodle goes. Doodles point AT the hero's real UI (the logo, the
 * rating, the Trailer button), so they are planned from the live DOM rects of
 * those targets, in layer space (CSS px relative to the prop's layer, which
 * covers the hero section). A plan is rejected when any of its ink would land
 * on a button or a line of text (the heart round the logo and the figures
 * standing on it may touch the logo: that is the joke), or, on a desktop,
 * right of the text column and the seam (x >= 0.48 w), where Deadpool's mask is.
 */

import { createRng, type Pt } from "./pen";
import {
  arrowStrokes,
  boundsOf,
  crownStrokes,
  handed,
  heartStrokes,
  katanaStrokes,
  starStrokes,
  stickmanStrokes,
  tallyStrokes,
  unicornStrokes,
  type Box,
  type StickPose,
  type Stroke,
} from "./shapes";

export const PHONE_WIDTH = 768;
/** Desktop navbar height (DESIGN.md: exactly 64px). */
const NAVBAR = 64;

export type DoodleKind = "heart" | "arrow" | "stickman" | "unicorn" | "star" | "crown" | "tally" | "katanas";
export const DOODLE_KINDS: readonly DoodleKind[] = ["heart", "arrow", "stickman", "unicorn", "star", "crown", "tally", "katanas"];

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DoodleTargets {
  width: number;
  height: number;
  phone: boolean;
  /** The logo's drawn content (not its letterboxed <img> box). */
  logo: Rect | null;
  rating: Rect | null;
  trailer: Rect | null;
  watch: Rect | null;
  /** Buttons, links and lines of text the ink must stay off (the logo excluded). */
  keepOut: Rect[];
}

export interface DoodlePlan {
  kind: DoodleKind;
  strokes: Stroke[];
  /** Ink bounds (layer space). */
  box: Box;
}

export interface PlanOptions {
  size: number;
  seed: number;
  pose?: StickPose;
}

/** How far short of its target the arrow's tip stops (ink scale px): it points AT the button, never touches it. */
const ARROW_GAP = 14;
/** The least room left between an arrow's ink and the control it points at (px). */
const ARROW_CLEAR = 6;

/** The scale of the drawing for this hero: 1 on a 540px desktop hero. */
export function inkScale(t: Pick<DoodleTargets, "phone" | "height">, size: number): number {
  return size * (t.phone ? 0.72 : Math.min(1.2, Math.max(0.85, t.height / 540)));
}

/** The geometry of one doodle for these targets, before it is checked against the page. */
function shape(kind: DoodleKind, t: DoodleTargets, o: PlanOptions): Stroke[] | null {
  const k = inkScale(t, o.size);
  const rng = createRng(o.seed);
  const L = t.logo;
  switch (kind) {
    case "heart": {
      if (!L) return null;
      // Round the last letters (about the last quarter of the word).
      const lw = L.w * 0.25;
      const lcx = L.x + L.w - lw / 2;
      const w = lw * 1.38;
      const h = Math.min(L.h * 1.8, 190 * k);
      return heartStrokes(lcx + w * 0.02, L.y + L.h / 2 - h * 0.37, w, h, rng);
    }
    case "stickman": {
      if (t.phone) {
        // Phone: the picture above the logo is busy; he stands in the text block's right
        // gutter, level with the Watch row, waving.
        const W = t.watch;
        if (!W) return null;
        const H = 94 * k;
        return stickmanStrokes(W.x + W.w + H * 0.55, W.y + W.h, H, o.pose ?? "rest");
      }
      if (!L) return null;
      return stickmanStrokes(L.x + L.w * 0.3, L.y + 1, 100 * k, o.pose ?? "rest");
    }
    case "crown": {
      if (!L) return null;
      const w = Math.min(62 * k, Math.max(32 * k, L.w * 0.11));
      return crownStrokes(L.x + L.w * 0.066, L.y - 2, w, w * 0.62, -0.2);
    }
    case "star": {
      const R = t.rating;
      if (!R) return null;
      const r = 17 * k;
      return starStrokes(R.x + R.w + r * 2.1, R.y + R.h / 2, r, rng);
    }
    case "arrow": {
      // Phone (Dec 10 2026): the only room for it was the narrow gutter beside the Watch row,
      // and its loop and head ended up wrapped round the Trailer button. Doodles never touch
      // a control, so a phone gets no arrow.
      if (t.phone) return null;
      const T = t.trailer;
      const head = 15 * k;
      const loop = 10 * k;
      if (T) {
        const r = T.x + T.w;
        // From the free space right of the rating, down past the Watch row, stopping short of the button's top.
        return arrowStrokes(
          [r + 165 * k, T.y - 150 * k],
          [[r + 108 * k, T.y - 88 * k], [r + 84 * k, T.y - 40 * k], [r + 26 * k, T.y - 30 * k]],
          [T.x + T.w * 0.7, T.y - ARROW_GAP * k],
          loop,
          head,
          rng
        );
      }
      // No trailer: point at the Watch row instead, from its right.
      const W = t.watch;
      if (!W) return null;
      return arrowStrokes(
        [W.x + W.w + 130 * k, W.y - 40 * k],
        [[W.x + W.w + 70 * k, W.y + W.h / 2 + 8 * k]],
        [W.x + W.w + ARROW_GAP * k, W.y + W.h / 2],
        loop,
        head,
        rng
      );
    }
    case "unicorn": {
      const w = 120 * k;
      const h = 96 * k;
      if (t.phone) {
        const R = t.rating;
        if (!R) return null;
        return unicornStrokes(t.width - 14 - w * 0.8, R.y - 6 * k, w * 0.8, h * 0.8);
      }
      if (!L) return null;
      return unicornStrokes(L.x + L.w * 0.4, L.y - 26 * k - h, w, h);
    }
    case "tally": {
      if (!L || t.phone) return null;
      return tallyStrokes(L.x + L.w * 0.03, L.y - 86 * k, 30 * k, rng);
    }
    case "katanas": {
      const R = t.rating;
      if (!R || t.phone) return null;
      const w = 80 * k;
      return katanaStrokes(R.x + R.w + 82 * k, R.y - 44 * k, w, w * 1.08);
    }
  }
}

/** Kinds whose ink may touch the logo (round it, or standing on it). */
const ON_LOGO: ReadonlySet<DoodleKind> = new Set(["heart", "stickman", "crown"]);

function hits(p: Pt, r: Rect, m: number): boolean {
  return p[0] > r.x - m && p[0] < r.x + r.w + m && p[1] > r.y - m && p[1] < r.y + r.h + m;
}

/** Why a plan cannot go on this page (null = it can). */
export function rejectReason(kind: DoodleKind, strokes: readonly Stroke[], t: DoodleTargets): string | null {
  const box = boundsOf(strokes);
  if (box.w <= 0) return "empty";
  if (box.x < 4 || box.x + box.w > t.width - 4) return "edge";
  if (!t.phone && box.x + box.w > t.width * 0.48) return "seam";
  if (box.y < (t.phone ? 4 : NAVBAR + 8)) return "top";
  const keep = !ON_LOGO.has(kind) && t.logo ? [...t.keepOut, t.logo] : t.keepOut;
  // The arrow may come up to what it points at (never onto it, never touching it).
  const own = kind === "arrow" ? (t.trailer ?? t.watch) : null;
  for (const s of strokes)
    for (const p of s.pts)
      for (const r of keep) {
        const mine = own !== null && Math.abs(r.x - own.x) < 1 && Math.abs(r.y - own.y) < 1;
        if (hits(p, r, mine ? ARROW_CLEAR : 5)) return "covers-ui";
      }
  return null;
}

/** The doodle of this kind for these targets, or null when it does not fit this page. */
/** The big, long lines (the heart, the arrow) get a heavier hand so they read at a glance. */
const HEAVY: ReadonlySet<DoodleKind> = new Set(["heart", "arrow"]);

export function planDoodle(kind: DoodleKind, t: DoodleTargets, o: PlanOptions): DoodlePlan | null {
  const shaped = shape(kind, t, o);
  if (!shaped) return null;
  const raw = HEAVY.has(kind) ? shaped.map((s) => ({ ...s, weight: s.weight * 1.15 })) : shaped;
  const strokes = handed(raw, o.seed, inkScale(t, o.size));
  if (rejectReason(kind, strokes, t)) return null;
  return { kind, strokes, box: boundsOf(strokes) };
}

/** Development: why a kind does not fit ("ok" when it does). */
export function explainPlan(kind: DoodleKind, t: DoodleTargets, o: PlanOptions): string {
  const raw = shape(kind, t, o);
  if (!raw) return "no-target";
  return rejectReason(kind, handed(raw, o.seed, inkScale(t, o.size)), t) ?? "ok";
}

/** The stick figure in another pose, at the same place (same seed, so the same hand). */
export function stickmanPose(t: DoodleTargets, o: PlanOptions, pose: StickPose): Stroke[] | null {
  const raw = shape("stickman", t, { ...o, pose });
  return raw ? handed(raw, o.seed, inkScale(t, o.size)) : null;
}

export function overlaps(a: Box, b: Box, m = 10): boolean {
  return a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
}

// ---- DOM ------------------------------------------------------------------------------

const INTERACTIVE = "a, button, input, select, textarea, summary, [role='button'], [role='link'], [role='tab']";

/** Where an <img>'s picture is drawn inside its box (object-fit contain / fill / none). */
export function containRect(box: Rect, naturalW: number, naturalH: number, fit: string, pos = { x: 0.5, y: 0.5 }): Rect {
  if (naturalW <= 0 || naturalH <= 0 || fit === "fill" || fit === "cover") return box;
  const s = Math.min(box.w / naturalW, box.h / naturalH, fit === "none" ? 1 : Infinity);
  const w = naturalW * s;
  const h = naturalH * s;
  return { x: box.x + (box.w - w) * pos.x, y: box.y + (box.h - h) * pos.y, w, h };
}

/** `object-position` as shares ("0% 50%", "left center", ...); centre when unreadable. */
export function parseObjectPosition(v: string): { x: number; y: number } {
  const word: Record<string, number> = { left: 0, top: 0, center: 0.5, right: 1, bottom: 1 };
  const parts = v.trim().split(/\s+/);
  const read = (p: string | undefined): number => {
    if (!p) return 0.5;
    if (p in word) return word[p];
    const m = p.match(/^(-?[\d.]+)%$/);
    return m ? Number(m[1]) / 100 : 0.5;
  };
  return { x: read(parts[0]), y: read(parts[1]) };
}

function hasOwnText(el: Element): boolean {
  for (const n of Array.from(el.childNodes)) if (n.nodeType === 3 && (n.textContent ?? "").trim() !== "") return true;
  return false;
}

/** Measures the hero. Reads layout: call on resize and as content streams in, never per frame. */
export function measureTargets(layer: HTMLElement, section: HTMLElement): DoodleTargets {
  const o = layer.getBoundingClientRect();
  const width = Math.max(1, o.width);
  const height = Math.max(1, o.height);
  const phone = window.innerWidth < PHONE_WIDTH;
  const rel = (r: DOMRect): Rect => ({ x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height });
  const skip = (el: Element) => layer.contains(el) || el.closest("[data-title-fx], [data-title-stage]") !== null;

  let logo: Rect | null = null;
  const img = section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
  if (img && img.complete && img.naturalWidth > 0) {
    const r = img.getBoundingClientRect();
    if (r.width > 4) {
      const cs = getComputedStyle(img);
      logo = containRect(rel(r), img.naturalWidth, img.naturalHeight, cs.objectFit, parseObjectPosition(cs.objectPosition));
    }
  }
  const ratingEl = section.querySelector("[data-testid='ratings-bar']");
  const watchEl = section.querySelector("[data-testid='watch-options']");
  const article = section.closest("[data-title-theme]") ?? section.parentElement;
  const trailerEl =
    article?.querySelector("[data-title-cta='trailer']") ??
    Array.from(article?.querySelectorAll("button") ?? []).find((b) => (b.textContent ?? "").trim() === "Trailer") ??
    null;
  const box = (el: Element | null): Rect | null => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return r.width > 2 && r.height > 2 ? rel(r) : null;
  };

  // Everything the ink must not cover: controls and text in the hero, and the controls just under it.
  const keepOut: Rect[] = [];
  const take = (el: Element) => {
    if (skip(el) || el.closest("[data-testid='hero-logo']")) return;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.width > width * 0.95) return;
    const rr = rel(r);
    if (rr.y > height + 160 || rr.y + rr.h < -10) return;
    keepOut.push(rr);
  };
  for (const el of Array.from(section.querySelectorAll("*"))) {
    if (el.matches(INTERACTIVE) || hasOwnText(el) || el.matches("[data-testid='ratings-bar'], [data-testid='watch-options'], img:not([data-hero-backdrop])")) take(el);
  }
  if (article) for (const el of Array.from(article.querySelectorAll(INTERACTIVE))) if (!section.contains(el)) take(el);

  return { width, height, phone, logo, rating: box(ratingEl), trailer: box(trailerEl), watch: box(watchEl), keepOut };
}
