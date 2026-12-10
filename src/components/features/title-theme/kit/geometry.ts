/**
 * Pure geometry for hero props: boxes, circles, and where a point of the
 * backdrop picture lands on screen. No DOM; unit-tested.
 */

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Circle {
  x: number;
  y: number;
  r: number;
}

export interface Point {
  x: number;
  y: number;
}

/**
 * Where image point (u, v) (shares of the image) lands inside its <img> box, for
 * object-fit fill / cover / contain with the given focal point (object-position
 * as shares). `scale` is CSS px per image px.
 */
export function imagePoint(
  box: Rect,
  natural: { w: number; h: number },
  fit: string,
  focal: Point,
  u: number,
  v: number
): { x: number; y: number; scale: number } {
  if (fit === "fill" || natural.w <= 0 || natural.h <= 0) {
    return { x: box.left + u * box.width, y: box.top + v * box.height, scale: box.width / Math.max(1, natural.w) };
  }
  const s =
    fit === "contain"
      ? Math.min(box.width / natural.w, box.height / natural.h)
      : Math.max(box.width / natural.w, box.height / natural.h);
  const w = natural.w * s;
  const h = natural.h * s;
  return { x: box.left + (box.width - w) * focal.x + u * w, y: box.top + (box.height - h) * focal.y + v * h, scale: s };
}

/** An inline `object-position: X% Y%` as shares; the centre when it is not in percent. */
export function parseFocal(objectPosition: string): Point {
  const m = objectPosition.match(/(-?[\d.]+)%\s+(-?[\d.]+)%/);
  return m ? { x: Number(m[1]) / 100, y: Number(m[2]) / 100 } : { x: 0.5, y: 0.5 };
}

/**
 * Where an image of natural size nw x nh is drawn inside `box` with
 * `object-fit: contain; object-position: left center` (how the hero logo sits).
 */
export function containLeft(nw: number, nh: number, box: Rect): Rect {
  if (nw <= 0 || nh <= 0) return box;
  const scale = Math.min(box.width / nw, box.height / nh);
  const width = nw * scale;
  const height = nh * scale;
  return { left: box.left, top: box.top + (box.height - height) / 2, width, height };
}

/** The smallest box holding every given box; null for none. */
export function unionRect(rects: readonly (Rect | null | undefined)[]): Rect | null {
  let l = Infinity;
  let t = Infinity;
  let r = -Infinity;
  let b = -Infinity;
  for (const rc of rects) {
    if (!rc) continue;
    l = Math.min(l, rc.left);
    t = Math.min(t, rc.top);
    r = Math.max(r, rc.left + rc.width);
    b = Math.max(b, rc.top + rc.height);
  }
  return Number.isFinite(l) ? { left: l, top: t, width: r - l, height: b - t } : null;
}

/** The box grown by `by` on every side (negative shrinks, never below 0 size). */
export function inflateRect(rc: Rect, by: number): Rect {
  return { left: rc.left - by, top: rc.top - by, width: Math.max(0, rc.width + 2 * by), height: Math.max(0, rc.height + 2 * by) };
}

export function rectContains(rc: Rect, x: number, y: number): boolean {
  return x >= rc.left && x <= rc.left + rc.width && y >= rc.top && y <= rc.top + rc.height;
}

/** Whether a circle touches a box (a prop's body against a keep-out). */
export function circleHitsRect(c: Circle, rc: Rect): boolean {
  const nx = Math.max(rc.left, Math.min(c.x, rc.left + rc.width));
  const ny = Math.max(rc.top, Math.min(c.y, rc.top + rc.height));
  return (c.x - nx) ** 2 + (c.y - ny) ** 2 <= c.r * c.r;
}

/** Whether a box at (x, y) of size w x h stays clear of every keep-out (rects and circles). */
export function clearOf(box: Rect, keepOut: readonly (Rect | Circle)[]): boolean {
  for (const k of keepOut) {
    if ("r" in k) {
      if (circleHitsRect(k, box)) return false;
    } else if (box.left < k.left + k.width && box.left + box.width > k.left && box.top < k.top + k.height && box.top + box.height > k.top) {
      return false;
    }
  }
  return true;
}

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** 0 at edge0, 1 at edge1, smooth in between. */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
}
