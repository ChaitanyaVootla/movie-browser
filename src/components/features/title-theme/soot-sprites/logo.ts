/**
 * The hero logo as ground and as a mask. We load a CORS copy of the logo the
 * hero shows (both logo hosts send `Access-Control-Allow-Origin: *`), paint it
 * where the `<img>` draws it (`object-fit: contain; object-position: left`),
 * read its alpha once for the ledge, and keep a device-pixel copy that cuts
 * hiding sprites where a letter stands in front of them.
 */

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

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
  const ctx = probe.getContext("2d");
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

/**
 * A readable copy of the logo on screen. A CORS request is cached apart from
 * the page's own, so when the first copy comes back tainted or a different
 * shape, one more try is made with a distinct URL. Null: nothing readable.
 */
export async function loadReadableLogo(shown: HTMLImageElement): Promise<HTMLImageElement | null> {
  const src = shown.currentSrc || shown.src;
  if (!src) return null;
  const ok = (image: HTMLImageElement | null): image is HTMLImageElement => !!image && image.naturalWidth > 0 && readable(image);
  const sameShape = (a: HTMLImageElement) =>
    Math.abs(a.naturalWidth / Math.max(1, a.naturalHeight) / (shown.naturalWidth / Math.max(1, shown.naturalHeight)) - 1) < 0.01;
  const first = await loadImage(src);
  if (ok(first) && sameShape(first)) return first;
  const second = await loadImage(`${src}${src.includes("?") ? "&" : "?"}soot=1`);
  if (ok(second) && sameShape(second)) return second;
  return ok(first) ? first : ok(second) ? second : null;
}

/** Where an image of natural size nw x nh is drawn inside `box` (contain, left, centred vertically). */
export function containLeft(nw: number, nh: number, box: Rect): Rect {
  if (nw <= 0 || nh <= 0) return box;
  const scale = Math.min(box.width / nw, box.height / nh);
  const width = nw * scale;
  const height = nh * scale;
  return { left: box.left, top: box.top + (box.height - height) / 2, width, height };
}

/** The logo's alpha at its CSS size (for the ledge). */
export function logoPixels(image: HTMLImageElement, width: number, height: number): ImageData | null {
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
    return ctx.getImageData(0, 0, w, h);
  } catch (error: unknown) {
    void error;
    return null;
  }
}

/** The logo at device pixels, for cutting sprites that hide behind its letters. */
export function logoMask(image: HTMLImageElement, width: number, height: number, dpr: number): HTMLCanvasElement | null {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(width * dpr));
  c.height = Math.max(1, Math.round(height * dpr));
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, c.width, c.height);
  return c;
}
