/** Cuts the logo into its letters and lays them out in one picture with room around each, so that blurring one never touches the next. */
import { PAINTED_ONCE, readAlpha } from "../kit";
import type { LetterBox } from "./stand";

const INK = 110;
export const PAD = 24;

export interface Cut {
  sheet: HTMLCanvasElement;
  width: number;
  height: number;
  letters: {
    box: LetterBox;
    /** Its place in the sheet, in pixels: left, top, width, height. */
    at: [number, number, number, number];
    /** Highest ink per column of the box, from the foot line up. */
    tops: Float32Array;
  }[];
}

/** Numbers the separate shapes from left to right; soft edges go to the nearest one. 0 = nothing. */
export function shapesOf(alpha: ArrayLike<number>, w: number, h: number): { id: Uint8Array; boxes: [number, number, number, number][] } {
  const raw = new Int32Array(w * h);
  const found: { n: number; size: number; box: [number, number, number, number] }[] = [];
  const stack: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (raw[i] || alpha[i] <= INK) continue;
    const n = found.length + 1;
    const box: [number, number, number, number] = [w, h, 0, 0];
    let size = 0;
    raw[i] = n;
    stack.push(i);
    while (stack.length) {
      const j = stack.pop()!;
      const [x, y] = [j % w, (j / w) | 0];
      size++;
      [box[0], box[1], box[2], box[3]] = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x + 1), Math.max(box[3], y + 1)];
      for (const k of [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j - w, j + w]) {
        if (k < 0 || k >= w * h || raw[k] || alpha[k] <= INK) continue;
        raw[k] = n;
        stack.push(k);
      }
    }
    found.push({ n, size, box });
  }
  const kept = found.filter((f) => f.size > w * h * 0.004).sort((a, b) => a.box[0] - b.box[0]);
  const rank = new Uint8Array(found.length + 1);
  kept.forEach((f, i) => (rank[f.n] = i + 1));
  let id = Uint8Array.from(raw, (n) => rank[n]);
  for (let pass = 0; pass < 3; pass++) {
    const next = id.slice();
    for (let i = 0; i < w * h; i++) {
      if (id[i] || !alpha[i]) continue;
      const x = i % w;
      next[i] = (x > 0 && id[i - 1]) || (x < w - 1 && id[i + 1]) || (i >= w && id[i - w]) || (i + w < w * h && id[i + w]) || 0;
    }
    id = next;
  }
  return { id, boxes: kept.map((f) => f.box) };
}

/** Null when the logo cannot be read or does not fall into two to eight letters. */
export function cutLetters(image: HTMLImageElement): Cut | null {
  const [w, h] = [image.naturalWidth, image.naturalHeight];
  const alpha = w && h ? readAlpha(image, w, h) : null;
  if (!alpha) return null;
  const { id, boxes } = shapesOf(alpha, w, h);
  if (boxes.length < 2 || boxes.length > 8) return null;
  const sheet = document.createElement("canvas");
  const wide = boxes.map((b) => Math.min(w, b[2] + 3) - Math.max(0, b[0] - 3));
  sheet.width = wide.reduce((s, n) => s + n + PAD * 2, 0);
  sheet.height = h + PAD * 2;
  const g = sheet.getContext("2d", PAINTED_ONCE);
  const whole = document.createElement("canvas");
  [whole.width, whole.height] = [w, h];
  const wg = whole.getContext("2d", PAINTED_ONCE);
  if (!g || !wg) return null;
  wg.drawImage(image, 0, 0);
  const px = wg.getImageData(0, 0, w, h).data;
  const k = 500 / w;
  let left = PAD;
  const letters = boxes.map((b, n) => {
    const x0 = Math.max(0, b[0] - 3);
    const part = g.createImageData(wide[n], h);
    const tops = new Float32Array(wide[n]);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < wide[n]; x++) {
        const i = y * w + x + x0;
        if (id[i] !== n + 1) continue;
        const o = (y * wide[n] + x) * 4;
        for (let c = 0; c < 4; c++) part.data[o + c] = px[i * 4 + c];
        if (!tops[x] && px[i * 4 + 3] > INK) tops[x] = (h - y) * k;
      }
    }
    g.putImageData(part, left, PAD);
    const at: [number, number, number, number] = [left, PAD, wide[n], h];
    left += wide[n] + PAD * 2;
    return { box: { left: x0 * k, right: (x0 + wide[n]) * k, height: (h - b[1]) * k, bottom: (h - b[3]) * k }, at, tops };
  });
  return {
    sheet, width: sheet.width, height: sheet.height, letters,
  };
}
