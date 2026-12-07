/**
 * Samples the hero backdrop once (64px wide) so lights that come from the
 * picture (god rays, the flare, a low sun) can start at its brightest spot.
 * Needs a CORS-enabled URL; any failure resolves to null and the light uses
 * its default position.
 */

import type { LumaGrid } from "./scene";

const cache = new Map<string, Promise<LumaGrid | null>>();

export function loadLumaGrid(src: string): Promise<LumaGrid | null> {
  const hit = cache.get(src);
  if (hit) return hit;
  const p = new Promise<LumaGrid | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      try {
        const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
        const gw = 48;
        const gh = Math.max(8, Math.round(gw / aspect));
        const c = document.createElement("canvas");
        c.width = gw;
        c.height = gh;
        const g = c.getContext("2d", { willReadFrequently: true });
        if (!g) return resolve(null);
        g.drawImage(img, 0, 0, gw, gh);
        const d = g.getImageData(0, 0, gw, gh).data;
        const raw = new Float32Array(gw * gh);
        const warmRaw = new Float32Array(gw * gh);
        for (let k = 0; k < gw * gh; k++) {
          const r = d[k * 4] / 255;
          const gr = d[k * 4 + 1] / 255;
          const b = d[k * 4 + 2] / 255;
          raw[k] = 0.2126 * r + 0.7152 * gr + 0.0722 * b;
          warmRaw[k] = r - b;
        }
        // 5x5 box blur: we want a bright REGION (a sky, a sun), not a pixel.
        const luma = new Float32Array(gw * gh);
        const warm = new Float32Array(gw * gh);
        for (let y = 0; y < gh; y++) {
          for (let x = 0; x < gw; x++) {
            let s = 0;
            let sw = 0;
            let n = 0;
            for (let dy = -2; dy <= 2; dy++) {
              for (let dx = -2; dx <= 2; dx++) {
                const xx = x + dx;
                const yy = y + dy;
                if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue;
                s += raw[yy * gw + xx];
                sw += warmRaw[yy * gw + xx];
                n++;
              }
            }
            luma[y * gw + x] = s / n;
            warm[y * gw + x] = sw / n;
          }
        }
        resolve({ gw, gh, aspect, luma, warm });
      } catch (error: unknown) {
        // A tainted canvas (no CORS) throws on getImageData: fall back quietly.
        void error;
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
  cache.set(src, p);
  return p;
}
