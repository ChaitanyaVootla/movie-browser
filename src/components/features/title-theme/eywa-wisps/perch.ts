/**
 * Where a woodsprite may land on the title: points on the top edges of the
 * logo's real letters, read from its pixels (never a gap between letters).
 * `perchPoints` is pure (tested on synthetic bitmaps); `readLogoPerches` loads
 * a readable copy of the logo the hero shows and maps the points to the layer.
 */

import type { Box, Point } from "./layout";

const INK = 110;

/**
 * Landing points from RGBA pixels (`w` x `h`, the logo at its CSS size), CSS px
 * from the bitmap's top left. A point is the top of a letter stroke in the
 * first line of letters: the highest ink within `reach` px either side, with at
 * least `depth` px of letter under it; points are at least `apart` px apart.
 */
export function perchPoints(data: Uint8ClampedArray, w: number, h: number, reach = 7, depth = 6, apart = 26): Point[] {
  if (w < 8 || h < 8 || data.length < w * h * 4) return [];
  const ink = (x: number, y: number) => data[(y * w + x) * 4 + 3] > INK;
  // The first line of letters: from the first inked row to the first clear band under it.
  const rowMin = Math.max(2, Math.round(w * 0.01));
  let lineTop = -1;
  let lineBottom = h;
  let empty = 0;
  for (let y = 0; y < h; y++) {
    let n = 0;
    for (let x = 0; x < w; x++) if (ink(x, y)) n++;
    if (lineTop < 0) {
      if (n >= rowMin) lineTop = y;
    } else if (n === 0) {
      empty++;
      if (empty >= Math.max(2, Math.round(h * 0.03))) {
        lineBottom = y - empty + 1;
        break;
      }
    } else empty = 0;
  }
  if (lineTop < 0) return [];
  const top = new Float32Array(w).fill(Infinity);
  for (let x = 0; x < w; x++) {
    for (let y = lineTop; y < lineBottom; y++) {
      if (!ink(x, y)) continue;
      // A real stroke, not a speck: `depth` px of ink under the edge.
      let run = 0;
      while (y + run < lineBottom && ink(x, y + run)) run++;
      if (run >= depth) top[x] = y;
      break;
    }
  }
  const points: Point[] = [];
  const upper = lineTop + (lineBottom - lineTop) * 0.6;
  for (let x = reach; x < w - reach; x++) {
    const y = top[x];
    if (!Number.isFinite(y) || y > upper) continue;
    let highest = true;
    for (let k = x - reach; k <= x + reach && highest; k++) if (top[k] < y - 1) highest = false;
    if (!highest) continue;
    const last = points[points.length - 1];
    if (last && x - last.x < apart) {
      // Keep the higher of two close candidates.
      if (y < last.y) points[points.length - 1] = { x, y };
      continue;
    }
    points.push({ x, y });
  }
  return points;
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

/**
 * Landing points on the logo as shown, in layer space (`logo` = the `<img>`'s
 * box in the layer). Empty when the hero has a text title, or the logo cannot
 * be read (no CORS copy): then nobody lands.
 */
export async function readLogoPerches(shown: HTMLImageElement | null, logo: Box | null): Promise<Point[]> {
  if (!shown || !logo || logo.width < 8 || logo.height < 8) return [];
  const src = shown.currentSrc || shown.src;
  if (!src) return [];
  const image = await loadImage(src);
  if (!image || image.naturalWidth <= 0 || image.naturalHeight <= 0) return [];
  // The <img> is `object-fit: contain`; where the picture sits in its box follows object-position.
  const scale = Math.min(logo.width / image.naturalWidth, logo.height / image.naturalHeight);
  const dw = Math.max(1, Math.round(image.naturalWidth * scale));
  const dh = Math.max(1, Math.round(image.naturalHeight * scale));
  const position = getComputedStyle(shown).objectPosition.split(" ");
  const share = (v: string | undefined) => (v && v.endsWith("%") ? Number.parseFloat(v) / 100 : 0.5);
  const left = logo.left + (logo.width - dw) * share(position[0]);
  const top = logo.top + (logo.height - dh) * share(position[1]);
  const canvas = document.createElement("canvas");
  canvas.width = dw;
  canvas.height = dh;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  ctx.drawImage(image, 0, 0, dw, dh);
  try {
    const pixels = ctx.getImageData(0, 0, dw, dh);
    return perchPoints(pixels.data, dw, dh).map((p) => ({ x: left + p.x, y: top + p.y }));
  } catch (error: unknown) {
    // A tainted canvas (the copy came without CORS headers): no landing.
    void error;
    return [];
  }
}
