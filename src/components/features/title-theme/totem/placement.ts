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
