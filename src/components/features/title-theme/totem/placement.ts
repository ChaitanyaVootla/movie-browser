/**
 * Where the top stands: a point on the roof of the Inception still, given in
 * IMAGE coordinates (u, v as a share of the picture) and mapped through the
 * hero's real crop (object-fit + object-position of the backdrop <img>), so it
 * stays on the roof at every width. Pure.
 */

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export type Fit = "cover" | "contain" | "fill";

/** The roof spots, read off the still (1280x720 `/8ZTVqvKDQ8emSGUEMjsS4yHAwrp.jpg`). */
export const ROOF = {
  /** Desktop: open floor in the seam right of the title, left of the team (hero x ~0.45 w, y 0.82 h). */
  desk: { u: 0.19, v: 0.82 },
  /**
   * Phone: the picture is a full 16:9 above the title, and its right side is the
   * parapet and the building's wall (no floor). The open floor left of the team,
   * just above the centred logo, is the only flat surface clear of faces and text.
   */
  phone: { u: 0.14, v: 0.74 },
} as const;

/** Top height as a share of the rendered picture's height (before `size`). */
export const TOP_HEIGHT = { desk: 0.12, phone: 0.14 } as const;

export interface Spot {
  /** The point of the top, CSS px in the layer's space. */
  x: number;
  y: number;
  /** Top height, CSS px. */
  height: number;
  /** Beside the logo (on its baseline), not standing on its last letter. */
  beside?: boolean;
}

/**
 * v2 (owner feedback): the top stands BESIDE THE LOGO, on an implied surface at
 * the logo's baseline, about as tall as the logo's capitals. Right of the logo
 * when there is room; otherwise standing on the logo's last letter. Pure.
 *
 * `layerWidth` is the hero's width; `size` the authored multiplier.
 */
export function besideLogo(logo: Rect, layerWidth: number, phone: boolean, size: number): Spot {
  // A caps-only wordmark's box is its cap height; a taller box (two lines, a
  // tagline) is capped so the top stays a small object.
  const cap = Math.min(logo.height, phone ? 34 : 64);
  // Phone (Dec 10 2026, owner: "small on phone"): 1.25 x the capitals and never under 46px
  // (it was the cap height, ~45px at size 1.6 and 28 at size 1).
  const height = phone ? Math.max(46, cap * 1.25 * size) : Math.max(30, cap * 0.95 * size);
  // v3b: the slab is centred under the top, so the top sits further out to keep the
  // slab's left edge clear of the last letter. A phone's gutter is too narrow for that:
  // there the body clears the letters and the slab's soft left end runs under the last one.
  const gap = height * (phone ? 0.42 : 1.1);
  const x = logo.left + logo.width + gap;
  // Room for the body (half-width ~0.37 h) plus a margin to the hero's edge.
  if (x + height * 0.5 + (phone ? 2 : 16) <= layerWidth) {
    return { x, y: logo.top + logo.height, height, beside: true };
  }
  // No room on the right: it stands on top of the logo's last letter.
  return { x: logo.left + logo.width - height * 0.45, y: logo.top, height: height * 0.85 };
}

export interface ImagePoint {
  /** CSS px in the same space as `box`. */
  x: number;
  y: number;
  /** Rendered picture height in CSS px (after the crop's scaling). */
  pictureHeight: number;
}

/** Parse a CSS object-position like "60% 45%" into 0..1 shares (fallback centre). */
export function parseObjectPosition(raw: string | null | undefined): { x: number; y: number } {
  const parts = (raw ?? "").trim().split(/\s+/);
  const one = (s: string | undefined, fallback: number) => {
    if (!s) return fallback;
    if (s === "left" || s === "top") return 0;
    if (s === "right" || s === "bottom") return 1;
    if (s === "center") return 0.5;
    const m = /^(-?[\d.]+)%$/.exec(s);
    const n = m ? Number(m[1]) / 100 : NaN;
    return Number.isFinite(n) ? n : fallback;
  };
  return { x: one(parts[0], 0.5), y: one(parts[1], 0.5) };
}

/**
 * Map an image point (u, v in 0..1 of the natural picture) to the box the
 * <img> occupies, honouring object-fit and object-position.
 */
export function imagePoint(
  box: Rect,
  natural: { width: number; height: number },
  fit: Fit,
  pos: { x: number; y: number },
  u: number,
  v: number
): ImagePoint {
  const nw = natural.width > 0 ? natural.width : 16;
  const nh = natural.height > 0 ? natural.height : 9;
  if (fit === "fill") {
    return { x: box.left + u * box.width, y: box.top + v * box.height, pictureHeight: box.height };
  }
  const scale = fit === "cover" ? Math.max(box.width / nw, box.height / nh) : Math.min(box.width / nw, box.height / nh);
  const w = nw * scale;
  const h = nh * scale;
  const ox = box.left + (box.width - w) * pos.x;
  const oy = box.top + (box.height - h) * pos.y;
  return { x: ox + u * w, y: oy + v * h, pictureHeight: h };
}
