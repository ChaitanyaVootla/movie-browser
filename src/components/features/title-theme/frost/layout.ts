/**
 * Where the frost may grow, in layer space (CSS px relative to the prop's
 * layer, which covers the hero section), and where its ferns start.
 *
 * Desktop: from the hero's left edge and top-left corner across the empty dark
 * above and beside the title, to at most `reach` of the width (Elsa is right of
 * that). It thins under the logo and the navbar's links and never enters the
 * meta row or the buttons. Phone: from the left edge at the top of the title
 * block, round the centred meta row.
 */

import type { Field, Rect, StemSeed, Thin } from "./grow";
import type { FrostParams } from "./params";

export const PHONE_WIDTH = 768;
const DEG = Math.PI / 180;

export interface FieldInput {
  width: number;
  height: number;
  phone: boolean;
  logo: Rect | null;
  /** The meta row, badges and buttons under the logo, as one rect (or null). */
  meta: Rect | null;
  params: FrostParams;
}

export interface Layout {
  field: Field;
  seeds: StemSeed[];
  /** Pointer frost sizes (radius, CSS px): a resting pointer, a click. */
  seedR: number;
  burstR: number;
  /** Canvas extent (from the layer's top-left). */
  canvasW: number;
  canvasH: number;
}

function grow(r: Rect, m: number): Rect {
  return { left: r.left - m, top: r.top - m, width: r.width + 2 * m, height: r.height + 2 * m };
}

export function frostLayout(input: FieldInput): Layout {
  const { width: w, height: h, phone, params } = input;
  const logo = input.logo ?? { left: w * 0.04, top: h * 0.38, width: w * 0.32, height: h * 0.22 };
  const lt = logo.top;
  const thin: Thin[] = [{ rect: logo, k: 0.3 }];
  const blocked: Rect[] = input.meta ? [grow(input.meta, phone ? 12 : 16)] : [];
  if (phone) {
    const scale = params.size * Math.max(0.6, Math.min(1, h / 540)) * 0.9;
    const xMax = w * 0.6;
    const field: Field = { width: w, height: h, xMax, yMin: Math.max(0, lt - h * 0.07), yMax: h - 4, blocked, thin, scale };
    // Dec 10 2026: the second fern used to start under the logo and run right, straight
    // over the tagline. Now it starts in the gutter left of the logo and climbs up-right,
    // away from the letters, into the band above them.
    const seeds: StemSeed[] = [
      { x: 0, y: lt - 8, ang: 8 * DEG, L: xMax * 0.95 * params.size },
      { x: 0, y: lt + Math.min(logo.height * 0.45, 40), ang: -30 * DEG, L: xMax * 0.45 * params.size },
      { x: 0, y: h * 0.86, ang: -24 * DEG, L: xMax * 0.6 * params.size },
    ];
    return { field, seeds, seedR: h * 0.05, burstR: h * 0.09, canvasW: w, canvasH: h };
  }
  const scale = params.size * Math.max(0.75, Math.min(1.3, h / 540));
  const xMax = Math.max(logo.left + logo.width * 0.6, params.reach * w);
  // The navbar's links: frost runs under them, faintly.
  thin.push({ rect: { left: 0, top: 0, width: Math.min(w * 0.33, 470), height: 60 }, k: 0.4 });
  const field: Field = { width: w, height: h, xMax, yMin: 0, yMax: h - 4, blocked, thin, scale };
  const L = params.size;
  const seeds: StemSeed[] = [
    // Along the band between the navbar and the logo (the longest; it starts first).
    { x: 0, y: Math.min(h * 0.24, lt - 70), ang: 3 * DEG, L: xMax * 0.86 * L },
    // From the top edge right of the navbar's links, down toward the logo's end.
    { x: w * 0.36, y: 0, ang: 104 * DEG, L: lt * 1.0 * L },
    // A short corner fern.
    { x: 0, y: 0, ang: 36 * DEG, L: Math.min(lt * 0.9, xMax * 0.34) * L },
    // From the left edge, behind the logo (thinned there).
    { x: 0, y: lt + logo.height * 0.55, ang: -7 * DEG, L: xMax * 0.5 * L },
  ];
  return { field, seeds, seedR: h * 0.04, burstR: h * 0.08, canvasW: Math.min(w, Math.ceil(xMax + 40)), canvasH: h };
}

// ---- DOM measuring ---------------------------------------------------------------------

function rectOf(el: Element, origin: DOMRect): Rect {
  const r = el.getBoundingClientRect();
  return { left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height };
}

/** The logo's drawn rect in layer space (object-fit: contain aware). */
export function measureLogo(layer: HTMLElement, section: HTMLElement): Rect | null {
  const origin = layer.getBoundingClientRect();
  const img = section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
  const el = img ?? section.querySelector("[data-testid='hero-logo']");
  if (!el) return null;
  const box = rectOf(el, origin);
  if (box.width < 4 || box.height < 4) return null;
  if (!img || img.naturalWidth <= 0 || img.naturalHeight <= 0) return box;
  const cs = getComputedStyle(img);
  if (cs.objectFit !== "contain" && cs.objectFit !== "scale-down") return box;
  const s = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
  const dw = img.naturalWidth * s;
  const dh = img.naturalHeight * s;
  const m = cs.objectPosition.match(/(-?[\d.]+)%\s+(-?[\d.]+)%/);
  const px = m ? Number(m[1]) / 100 : 0.5;
  const py = m ? Number(m[2]) / 100 : 0.5;
  return { left: box.left + (box.width - dw) * px, top: box.top + (box.height - dh) * py, width: dw, height: dh };
}

/** Everything readable or clickable under the logo inside the hero, as one rect. */
export function measureMeta(layer: HTMLElement, section: HTMLElement, logo: Rect | null): Rect | null {
  const origin = layer.getBoundingClientRect();
  const below = logo ? logo.top + logo.height - 2 : origin.height * 0.55;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const el of section.querySelectorAll("a, button, span, p, blockquote, img, svg, [data-title-cta]")) {
    if (el.closest("[data-frost]") || el.closest("[data-testid='hero-logo']")) continue;
    const r = rectOf(el, origin);
    // Wide boxes are layout wrappers, except a line of text: the tagline (a <blockquote>,
    // nearly full width on a phone) was skipped as "wide" and the frost ran over it.
    const text = el.matches("p, blockquote");
    if (r.width < 2 || r.height < 2 || (r.width > origin.width * 0.6 && !text)) continue;
    if (r.top < below || r.top >= origin.height) continue;
    x0 = Math.min(x0, r.left);
    y0 = Math.min(y0, r.top);
    x1 = Math.max(x1, r.left + r.width);
    y1 = Math.max(y1, Math.min(origin.height, r.top + r.height));
  }
  return Number.isFinite(x0) ? { left: x0, top: y0, width: x1 - x0, height: y1 - y0 } : null;
}
