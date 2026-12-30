/** The title's letters: where they are, and the upper edges that sand lies on. Pure but for the canvas. */
import type { Rect } from "../kit";

export interface LetterMap {
  w: number;
  h: number;
  /** Red = letters, blue = how much a spot is an upper edge. */
  data: Uint8ClampedArray;
}
/** Room round the logo (css px): left, top, right, bottom. */
export const ROOM = [6, 6, 6, 8] as const;
export const roomy = (r: Rect): Rect => ({ left: r.left - ROOM[0], top: r.top - ROOM[1], width: r.width + ROOM[0] + ROOM[2], height: r.height + ROOM[1] + ROOM[3] });

/** `alpha` = the letters at `w` x `h`; `scale` = pixels per css px. */
export function mapLetters(alpha: ArrayLike<number>, w: number, h: number, scale: number): LetterMap {
  const data = new Uint8ClampedArray(w * h * 4);
  const lie = Math.max(1, Math.round(1.7 * scale));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const a = alpha[i] / 255;
      const o = i * 4;
      data[o] = alpha[i];
      let edge = 0;
      for (let k = 1; k <= lie; k++) edge = Math.max(edge, (1 - (y >= k ? alpha[i - k * w] / 255 : 0)) * (1 - (k - 1) / lie));
      data[o + 2] = 255 * a * edge;
      data[o + 3] = 255;
    }
  }
  return { w, h, data };
}

/** The logo as shown at `box`, read from a copy; null when it cannot be read. */
export function readLetters(copy: HTMLImageElement, box: Rect, scale: number): LetterMap | null {
  const all = roomy(box);
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(all.width * scale));
  c.height = Math.max(1, Math.round(all.height * scale));
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(copy, ROOM[0] * scale, ROOM[1] * scale, box.width * scale, box.height * scale);
  try {
    const px = ctx.getImageData(0, 0, c.width, c.height).data;
    const alpha = new Uint8Array(c.width * c.height);
    for (let i = 0; i < alpha.length; i++) alpha[i] = px[i * 4 + 3];
    return mapLetters(alpha, c.width, c.height, scale);
  } catch (error: unknown) {
    void error;
    return null;
  }
}
