/**
 * The sling-ring's world in layer space (CSS px relative to the prop's layer):
 * where a portal may open (the zone), what it keeps clear of (the letters' real
 * tops when the logo is readable, the rows under the logo, the head and the
 * figure in the picture), where it opens by itself, its sizes, and the canvas's
 * extent. `slingScene`, `fits` and `placePortal` are pure; `measureSlingScene`
 * reads the DOM through the kit.
 */

import { circleHitsRect, clamp, type Circle, type Point, type Rect } from "../kit/geometry";
import { backdropPoint, faceKeepOut, measureBackdrop, measureLogo, NAVBAR_PX, PHONE_WIDTH } from "../kit/hero-dom";
import type { SlingRingParams } from "./params";

export { PHONE_WIDTH };

/** The letters' top edge per CSS px column, from `left` (Infinity = no ink in that column). */
export interface InkProfile {
  left: number;
  tops: Float32Array;
}

export interface SlingScene {
  width: number;
  height: number;
  phone: boolean;
  /** Where a portal's ring may sit, and where a drawn circle counts. */
  zone: Rect;
  /** Sparks fade out above this line (the navbar's bottom on desktop). */
  ceiling: number;
  logo: Rect | null;
  ink: InkProfile | null;
  /** Boxes and circles a portal keeps clear of. */
  rects: Rect[];
  circles: Circle[];
  /** Where it opens by itself (null when nothing fits). */
  home: Circle | null;
  /** Radii: the default, a tap's (phone), and the clamp for a drawn circle. */
  r: number;
  tapR: number;
  rMin: number;
  rMax: number;
  /** The canvas's extent in layer space. */
  canvas: Rect;
}

export interface SlingSceneInput {
  width: number;
  height: number;
  phone: boolean;
  logo: Rect | null;
  ink: InkProfile | null;
  face: Circle | null;
  /** The figure under the head (from the picture), kept clear. */
  figure: Rect | null;
  /** The backdrop picture's width on screen (a phone sizes the ring by it). */
  pictureWidth: number;
  params: SlingRingParams;
}

/** How far sparks fly past the ring, as room around the canvas. */
const SPARK_ROOM = 90;

/** Clearance around a ring of radius r: the glow and the first sparks. */
export function clearance(r: number): number {
  return Math.max(10, r * 0.16);
}

function inkTopAt(ink: InkProfile, x: number): number {
  const i = Math.round(x - ink.left);
  return i >= 0 && i < ink.tops.length ? ink.tops[i] : Infinity;
}

/** A ring of radius c.r at (c.x, c.y) sits in the zone and clear of the letters and every keep-out. */
export function fits(scene: Pick<SlingScene, "zone" | "ink" | "logo" | "rects" | "circles">, c: Circle): boolean {
  const { zone } = scene;
  if (c.x - c.r < zone.left || c.x + c.r > zone.left + zone.width) return false;
  if (c.y - c.r < zone.top || c.y + c.r > zone.top + zone.height) return false;
  const m = clearance(c.r);
  const R = c.r + m;
  if (scene.ink) {
    // Entirely above the letters' tops in every column it spans.
    for (let x = Math.ceil(c.x - R); x <= c.x + R; x += 2) {
      const top = inkTopAt(scene.ink, x);
      if (!Number.isFinite(top)) continue;
      const dy = Math.sqrt(Math.max(0, R * R - (x - c.x) * (x - c.x)));
      if (c.y + dy > top) return false;
    }
  } else if (scene.logo && circleHitsRect({ x: c.x, y: c.y, r: R }, scene.logo)) {
    return false;
  }
  for (const rc of scene.rects) if (circleHitsRect({ x: c.x, y: c.y, r: R }, rc)) return false;
  for (const k of scene.circles) if (Math.hypot(c.x - k.x, c.y - k.y) < R + k.r) return false;
  return true;
}

/**
 * The fitting ring nearest to `target`, at radius r or (when nothing fits) a
 * smaller one, down to `rMin`. With `near`, a smaller ring is preferred while the
 * full-size one would land more than `near` x its radius from the target (a
 * click opens it there, not far away). Null when not even the smallest fits.
 */
export function placePortal(
  scene: Pick<SlingScene, "zone" | "ink" | "logo" | "rects" | "circles" | "rMin">,
  target: Point,
  r: number,
  near = Infinity
): Circle | null {
  const { zone } = scene;
  let fallback: Circle | null = null;
  for (let rr = r; rr >= scene.rMin - 0.01; rr *= 0.9) {
    const step = Math.max(5, rr * 0.14);
    let best: Circle | null = null;
    let bestD = Infinity;
    for (let y = zone.top + rr; y <= zone.top + zone.height - rr; y += step) {
      for (let x = zone.left + rr; x <= zone.left + zone.width - rr; x += step) {
        const d = (x - target.x) ** 2 + (y - target.y) ** 2;
        if (d >= bestD) continue;
        const c = { x, y, r: rr };
        if (fits(scene, c)) {
          best = c;
          bestD = d;
        }
      }
    }
    if (best && Math.sqrt(bestD) <= near * rr) return best;
    fallback ??= best;
  }
  return fallback;
}

/** Pure: the scene for a hero of this size. */
export function slingScene(input: SlingSceneInput): SlingScene {
  const { width, height, phone, logo, ink, face, figure, params } = input;
  const ceiling = phone ? 0 : NAVBAR_PX;
  const zone: Rect = phone
    ? { left: 6, top: 8, width: width - 12, height: height - 14 }
    : { left: width * 0.02, top: ceiling + 8, width: width * 0.54, height: height - ceiling - 14 };
  const rects: Rect[] = [];
  // The rows under the logo (meta, buttons): a portal never sits on them.
  if (logo) rects.push({ left: logo.left - 8, top: logo.top + logo.height * 0.5, width: logo.width + 16, height: height });
  if (figure) rects.push(figure);
  const circles: Circle[] = face ? [face] : [];
  const r = phone ? (params.phoneSize * Math.max(1, input.pictureWidth || width)) / 2 : (params.size * height) / 2;
  const rMin = phone ? Math.max(26, r * 0.55) : height * 0.07;
  const rMax = phone ? r * 1.25 : height * 0.15;
  const tapR = phone ? Math.max(rMin, r * 0.8) : r;
  const scene: SlingScene = {
    width,
    height,
    phone,
    zone,
    ceiling,
    logo,
    ink,
    rects,
    circles,
    home: null,
    r,
    tapR,
    rMin,
    rMax,
    canvas: { left: 0, top: 0, width, height },
  };
  // Home: above the logo's right half on desktop; above the logo's left end on a phone.
  const target: Point = phone
    ? { x: width * 0.22, y: logo ? logo.top - r * 1.3 : height * 0.27 }
    : { x: params.homeX * width, y: params.homeY * height };
  scene.home = placePortal(scene, target, r);
  const left = Math.max(0, zone.left - SPARK_ROOM);
  const top = Math.max(ceiling, zone.top - SPARK_ROOM);
  const right = Math.min(width, zone.left + zone.width + SPARK_ROOM);
  scene.canvas = { left, top, width: Math.max(1, right - left), height: Math.max(1, height - top) };
  return scene;
}

/** A drawn circle's radius, clamped to the scene's range. */
export function drawnRadius(scene: Pick<SlingScene, "rMin" | "rMax">, r: number): number {
  return clamp(r, scene.rMin, scene.rMax);
}

/** The point is in the zone where a drawn circle counts (with `pad` px of slack). */
export function inZone(scene: Pick<SlingScene, "zone">, p: Point, pad = 0): boolean {
  const z = scene.zone;
  return p.x >= z.left - pad && p.x <= z.left + z.width + pad && p.y >= z.top - pad && p.y <= z.top + z.height + pad;
}

/**
 * Measures the hero (reads layout: call on resize and while content streams in).
 * `logoTops` is the analysed logo (letter tops in the image's own pixels, and the
 * ink box mapper) once loaded; null until then or when unreadable.
 */
export function measureSlingScene(
  layer: HTMLElement,
  section: HTMLElement,
  params: SlingRingParams,
  logoTops: { tops: Float32Array; w: number; h: number; ink: (box: Rect) => Rect } | null
): SlingScene {
  const origin = layer.getBoundingClientRect();
  const width = Math.max(1, origin.width);
  const height = Math.max(1, origin.height);
  const phone = window.innerWidth < PHONE_WIDTH;
  const backdrop = measureBackdrop(section, origin);
  const face = backdrop ? faceKeepOut(backdrop, params.faceX, params.faceY, params.faceR, width) : null;
  let figure: Rect | null = null;
  if (backdrop) {
    const a = backdropPoint(backdrop, params.figureX0, params.faceY);
    const b = backdropPoint(backdrop, params.figureX1, 1);
    if (b.x - a.x > 2) figure = { left: a.x, top: a.y, width: b.x - a.x, height: Math.max(1, b.y - a.y) };
  }
  const box = measureLogo(section, origin);
  let logo = box;
  let ink: InkProfile | null = null;
  if (box && logoTops) {
    const inkBox = logoTops.ink(box);
    logo = inkBox;
    ink = inkProfile(logoTops.tops, logoTops.w, logoTops.h, inkBox);
  }
  return slingScene({
    width,
    height,
    phone,
    logo,
    ink,
    face,
    figure,
    pictureWidth: backdrop ? Math.min(width, backdrop.rect.width) : width,
    params,
  });
}

/** Pure: the letter tops (image px, one per image column) as a profile per CSS px column of the ink box. */
export function inkProfile(tops: Float32Array, w: number, h: number, box: Rect): InkProfile {
  const n = Math.max(1, Math.round(box.width));
  const out = new Float32Array(n).fill(Infinity);
  const sx = w / Math.max(1, box.width);
  const sy = box.height / Math.max(1, h);
  for (let i = 0; i < n; i++) {
    // The highest ink across the image columns this CSS column covers.
    const a = Math.floor(i * sx);
    const b = Math.min(w - 1, Math.max(a, Math.floor((i + 1) * sx) - 1));
    let best = Infinity;
    for (let k = a; k <= b; k++) if (tops[k] < best) best = tops[k];
    if (Number.isFinite(best)) out[i] = box.top + best * sy;
  }
  return { left: box.left, tops: out };
}
