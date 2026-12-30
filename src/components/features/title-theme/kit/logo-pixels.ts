/**
 * The hero logo's real pixels: where its letters' tops are (for something to
 * land or perch on), and its alpha (a ledge, a mask).
 *
 * The <img> on screen is cross-origin and cannot be read. Load a CORS copy
 * (`loadReadableCopy`: both logo hosts, TMDB and our image CDN, send
 * `Access-Control-Allow-Origin: *`). A CORS request is cached apart from the
 * page's own, so when the first copy comes back tainted (a cached response
 * without the header) or a different shape, one retry is made with a distinct
 * URL. Null = nothing readable (a text title, a tainted copy): the prop must
 * still work without it.
 *
 * Pure analysis (`firstInkLine`, `letterTops`, `perchPoints`) works on a
 * one-channel alpha array (w * h) and is unit-tested.
 */

import { containLeft, type Point, type Rect } from "./geometry";

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

function readable(image: HTMLImageElement): boolean {
  const probe = document.createElement("canvas");
  probe.width = 1;
  probe.height = 1;
  const ctx = probe.getContext("2d", { willReadFrequently: true }); // read back at once: 4x faster on a big backdrop
  if (!ctx) return false;
  try {
    ctx.drawImage(image, 0, 0, 1, 1);
    ctx.getImageData(0, 0, 1, 1);
    return true;
  } catch (error: unknown) {
    // A tainted canvas: the cached copy came without CORS headers.
    return !(error instanceof DOMException);
  }
}

/** A readable (CORS) copy of an image on screen, or null. `bust` names the retry's query param. */
export async function loadReadableCopy(shown: HTMLImageElement, bust = "cors"): Promise<HTMLImageElement | null> {
  const src = shown.currentSrc || shown.src;
  if (!src) return null;
  const ok = (image: HTMLImageElement | null): image is HTMLImageElement => !!image && image.naturalWidth > 0 && readable(image);
  const aspect = (i: HTMLImageElement) => i.naturalWidth / Math.max(1, i.naturalHeight);
  const sameShape = (a: HTMLImageElement) => shown.naturalWidth === 0 || Math.abs(aspect(a) / aspect(shown) - 1) < 0.01;
  const first = await loadImage(src);
  if (ok(first) && sameShape(first)) return first;
  const second = await loadImage(`${src}${src.includes("?") ? "&" : "?"}${bust}=1`);
  if (ok(second) && sameShape(second)) return second;
  return ok(first) ? first : ok(second) ? second : null;
}

/** The image's alpha channel drawn at w x h (one byte per pixel), or null. */
export function readAlpha(image: HTMLImageElement, width: number, height: number): Uint8ClampedArray | null {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, w, h);
  try {
    const rgba = ctx.getImageData(0, 0, w, h).data;
    const alpha = new Uint8ClampedArray(w * h);
    for (let i = 0; i < w * h; i++) alpha[i] = rgba[i * 4 + 3];
    return alpha;
  } catch (error: unknown) {
    void error;
    return null;
  }
}

/**
 * Where the shown logo's letters are drawn in layer space: the <img> box with
 * `object-fit: contain; object-position: left` applied.
 */
export function logoInkBox(shown: HTMLImageElement, box: Rect): Rect {
  return containLeft(shown.naturalWidth, shown.naturalHeight, box);
}

const INK = 96;

/**
 * The first line of letters: from the first row with at least `minRun` inked
 * pixels to the first clear band (3% of the height, at least 2 rows) under it.
 */
export function firstInkLine(alpha: ArrayLike<number>, w: number, h: number, ink = INK): { top: number; bottom: number } | null {
  if (w < 1 || h < 1 || alpha.length < w * h) return null;
  const rowMin = Math.max(2, Math.round(w * 0.01));
  const gap = Math.max(2, Math.round(h * 0.03));
  let top = -1;
  let empty = 0;
  for (let y = 0; y < h; y++) {
    let n = 0;
    for (let x = 0; x < w; x++) if (alpha[y * w + x] > ink) n++;
    if (top < 0) {
      if (n >= rowMin) top = y;
    } else if (n === 0) {
      empty++;
      if (empty >= gap) return { top, bottom: y - empty + 1 };
    } else empty = 0;
  }
  return top < 0 ? null : { top, bottom: h };
}

/**
 * Per column, the y of the first real stroke (at least `depth` px of ink under
 * its edge, so specks do not count) between rows `from` and `to`; Infinity where
 * the column has none.
 */
export function letterTops(
  alpha: ArrayLike<number>,
  w: number,
  h: number,
  { from = 0, to = h, depth = 6, ink = INK }: { from?: number; to?: number; depth?: number; ink?: number } = {}
): Float32Array {
  const tops = new Float32Array(w).fill(Infinity);
  if (alpha.length < w * h) return tops;
  const isInk = (x: number, y: number) => alpha[y * w + x] > ink;
  for (let x = 0; x < w; x++) {
    for (let y = from; y < to; y++) {
      if (!isInk(x, y)) continue;
      let run = 0;
      while (y + run < to && isInk(x, y + run)) run++;
      if (run >= depth) tops[x] = y;
      break;
    }
  }
  return tops;
}

/**
 * Perch points on the letters' tops: local highest points (no column within
 * `reach` is more than 1px higher), above `maxY`, at least `apart` px apart
 * (of two close ones the higher is kept).
 */
export function perchPoints(tops: Float32Array, { reach = 7, apart = 26, maxY = Infinity }: { reach?: number; apart?: number; maxY?: number } = {}): Point[] {
  const w = tops.length;
  const points: Point[] = [];
  for (let x = reach; x < w - reach; x++) {
    const y = tops[x];
    if (!Number.isFinite(y) || y > maxY) continue;
    let highest = true;
    for (let k = x - reach; k <= x + reach && highest; k++) if (tops[k] < y - 1) highest = false;
    if (!highest) continue;
    const prev = points[points.length - 1];
    if (prev && x - prev.x < apart) {
      if (y < prev.y) points[points.length - 1] = { x, y };
      continue;
    }
    points.push({ x, y });
  }
  return points;
}
