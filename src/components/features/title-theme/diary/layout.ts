/**
 * Where the diary lies and how big it is, in layer space (CSS px relative to
 * the prop's layer, which covers the hero section).
 *
 * The book sits ABOVE the logo, as part of the title: it rests just over the
 * letters' tops (read from the logo's own alpha, so it can sit low over the
 * short letters and clear the tall ones) and never under the navbar.
 */

import type { DiaryParams } from "./params";

export const PHONE_WIDTH = 768;
/** Desktop navbar height (DESIGN.md: exactly 64px). */
export const NAVBAR = 64;

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The logo's ink tops: column i covers x in [left + i*step, left + (i+1)*step); NaN = no ink there. */
export interface InkTops {
  left: number;
  step: number;
  tops: readonly number[];
}

/** The book's own measures, book-local (origin at the spine's centre, x right, y down). */
export interface BookGeometry {
  /** Cover width, both boards open. */
  W: number;
  /** Cover height. */
  H: number;
  /** One page's width and height. */
  pw: number;
  ph: number;
  /** How far the boards stand out round the pages. */
  ov: number;
  /** The page block's visible edge (the stack of leaves). */
  stack: number;
}

export interface BookPlacement {
  /** The spine's centre in layer space. */
  cx: number;
  cy: number;
  /** Radians. */
  angle: number;
  g: BookGeometry;
  phone: boolean;
}

export function bookGeometry(W: number): BookGeometry {
  const ov = W * 0.034;
  const stack = W * 0.013;
  const pw = (W - 2 * ov - 2 * stack) / 2;
  const ph = pw / 0.74;
  return { W, H: ph + 2 * ov + stack, pw, ph, ov, stack };
}

/** Half the axis-aligned extent of the book rotated by `angle`. */
export function rotatedHalf(g: BookGeometry, angle: number): { hx: number; hy: number } {
  const c = Math.abs(Math.cos(angle));
  const s = Math.abs(Math.sin(angle));
  return { hx: (g.W / 2) * c + (g.H / 2) * s, hy: (g.W / 2) * s + (g.H / 2) * c };
}

/** The lowest y the book may reach over [x0, x1] before touching the logo's ink. */
export function inkLimit(x0: number, x1: number, logo: Rect | null, ink: InkTops | null): number {
  if (!logo) return Infinity;
  if (x1 < logo.left || x0 > logo.left + logo.width) return Infinity;
  if (!ink || ink.tops.length === 0) return logo.top;
  let lim = Infinity;
  const i0 = Math.max(0, Math.floor((x0 - ink.left) / ink.step));
  const i1 = Math.min(ink.tops.length - 1, Math.floor((x1 - ink.left) / ink.step));
  for (let i = i0; i <= i1; i++) {
    const t = ink.tops[i];
    if (t !== undefined && Number.isFinite(t)) lim = Math.min(lim, t);
  }
  return lim;
}

export interface PlaceInput {
  width: number;
  height: number;
  phone: boolean;
  logo: Rect | null;
  ink: InkTops | null;
  params: DiaryParams;
}

/**
 * Pure: the largest book (from the authored size down to a floor) that fits
 * between the navbar and the logo's ink, as near the authored x as it can be.
 * It rests close over the letters (a few px of air plus its shadow).
 */
export function placeBook(input: PlaceInput): BookPlacement {
  const { width, height, phone, logo, ink, params } = input;
  const angle = (params.tilt * Math.PI) / 180;
  const W0 =
    (phone
      ? Math.min(150, Math.max(112, width * 0.36))
      : Math.min(168, Math.max(112, height * 0.26))) * params.size;
  const floorW = phone ? 96 : 104;
  // Desktop: under the navbar's links (they end ~20px above its 64px edge).
  const topMin = phone ? 10 : NAVBAR - 10;
  const targetX = (phone ? params.phoneX : params.x) * width;
  const xMin = phone ? width * 0.06 : width * 0.04;
  const xMax = phone ? width * 0.94 : width * 0.44;
  // First near the authored spot, giving up to 15% of the size for it; then anywhere.
  const near = width * (phone ? 0.2 : 0.1);
  for (const pass of [0, 1]) {
    let W = W0;
    for (let k = 0; k < 8; k++) {
      if (pass === 0 && W < W0 * 0.85) break;
      const g = bookGeometry(W);
      const { hx, hy } = rotatedHalf(g, angle);
      // Below the book: air, then its shadow (it falls down and right).
      const below = 4 + g.W * 0.05;
      const lo = xMin + hx;
      const hi = xMax - hx;
      if (hi >= lo) {
        const candidates: number[] = [];
        for (let x = lo; x <= hi; x += 4) candidates.push(x);
        candidates.sort((a, b) => Math.abs(a - targetX) - Math.abs(b - targetX));
        for (const cx of candidates) {
          if (pass === 0 && Math.abs(cx - targetX) > near) break;
          const limit = inkLimit(cx - hx, cx + hx, logo, ink);
          const cyMax = Math.min(limit, height) - below - hy;
          const cyMin = topMin + hy;
          if (cyMax < cyMin) continue;
          // Rest close over the letters; with no logo under it, at the authored height.
          const cy = Number.isFinite(limit)
            ? cyMax
            : Math.max(cyMin, Math.min(cyMax, height * (phone ? 0.3 : 0.24)));
          return { cx, cy, angle, g, phone };
        }
      }
      if (W <= floorW) break;
      W = Math.max(floorW, W * 0.92);
    }
  }
  // Nothing fits (a giant logo): the smallest book at the authored spot.
  const g = bookGeometry(floorW);
  const { hy } = rotatedHalf(g, angle);
  return { cx: Math.max(xMin, Math.min(xMax, targetX)), cy: topMin + hy, angle, g, phone };
}

// ---- DOM measuring ---------------------------------------------------------------------

/** Where the logo's picture is drawn inside its <img> box (object-fit contain/fill, object-position). */
function drawnRect(img: HTMLImageElement, box: Rect): Rect {
  const cs = getComputedStyle(img);
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  if (nw <= 0 || nh <= 0 || (cs.objectFit !== "contain" && cs.objectFit !== "scale-down"))
    return box;
  const s = Math.min(box.width / nw, box.height / nh, cs.objectFit === "scale-down" ? 1 : Infinity);
  const w = nw * s;
  const h = nh * s;
  const m = cs.objectPosition.match(/(-?[\d.]+)%\s+(-?[\d.]+)%/);
  const px = m ? Number(m[1]) / 100 : 0.5;
  const py = m ? Number(m[2]) / 100 : 0.5;
  return {
    left: box.left + (box.width - w) * px,
    top: box.top + (box.height - h) * py,
    width: w,
    height: h,
  };
}

export function findLogo(section: HTMLElement): HTMLImageElement | null {
  return section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
}

/** The logo's drawn rect in layer space, or its wrapper's box when there is no picture. */
export function measureLogo(layer: HTMLElement, section: HTMLElement): Rect | null {
  const origin = layer.getBoundingClientRect();
  const img = findLogo(section);
  const el =
    img ?? section.querySelector("[data-testid='hero-logo']") ?? section.querySelector("h1");
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return null;
  const box = {
    left: r.left - origin.left,
    top: r.top - origin.top,
    width: r.width,
    height: r.height,
  };
  return img && img.naturalWidth > 0 ? drawnRect(img, box) : box;
}

/**
 * Loads a CORS copy of the logo and reads, per 2px column, where its ink
 * starts. Resolves null when it cannot (no picture, a tainted canvas, an error).
 */
export function loadInkTops(img: HTMLImageElement, rect: Rect): Promise<InkTops | null> {
  const src = img.currentSrc || img.src;
  if (!src || rect.width < 8) return Promise.resolve(null);
  return new Promise((resolve) => {
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.decoding = "async";
    im.onload = () => {
      try {
        const step = 2;
        const w = Math.max(2, Math.round(rect.width / step));
        const h = Math.max(2, Math.round(rect.height / step));
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        if (!ctx) return resolve(null);
        ctx.drawImage(im, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        const tops: number[] = [];
        const sy = rect.height / h;
        for (let x = 0; x < w; x++) {
          let top = NaN;
          for (let y = 0; y < h; y++) {
            if ((data[(y * w + x) * 4 + 3] ?? 0) > 48) {
              top = rect.top + y * sy;
              break;
            }
          }
          tops.push(top);
        }
        resolve({ left: rect.left, step: rect.width / w, tops });
      } catch (error: unknown) {
        void error; // a tainted canvas: no profile, the box is the limit
        resolve(null);
      }
    };
    im.onerror = () => resolve(null);
    im.src = src;
  });
}
