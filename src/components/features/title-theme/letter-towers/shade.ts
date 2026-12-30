/** How far behind a letter each spot of the cloud lies when the sun is low: the letters' long shadows. Pure. */
import type { Rect } from "../kit";
import { SUN } from "./noise";

/** As far as a shadow can reach, metres; 255 in the sheet. */
export const REACH = 260;
/** Pixels of the page per pixel of the sheet. */
export const COARSE = 2;

export interface Shade {
  /** Where the sheet lies (px, at roof height). */
  box: Rect;
  width: number;
  height: number;
  data: Uint8Array;
}

/** `alpha`: the logo's, w by h; `ink`: where it lies. The sun stands low at the foot, so the shadows run up the page. */
export function shadeOf(alpha: ArrayLike<number>, w: number, h: number, ink: Rect, u: number): Shade {
  const far = REACH * u;
  const lean = -SUN[0] / SUN[1];
  const left = Math.floor(ink.left - 8 * u);
  const top = Math.floor(ink.top - far * SUN[1] - 8 * u);
  const cols = Math.max(4, Math.ceil((ink.left + ink.width - SUN[0] * far - left) / COARSE));
  const rows = Math.max(4, Math.ceil((ink.top + ink.height + 8 * u - top) / COARSE));
  const dist = new Float32Array(cols * rows).fill(far);
  const step = Math.hypot(1, lean) * COARSE;
  const inked = (x: number, y: number) => {
    const [a, b] = [Math.floor(((x - ink.left) / ink.width) * w), Math.floor(((y - ink.top) / ink.height) * h)];
    return a >= 0 && b >= 0 && a < w && b < h && alpha[b * w + a] > 128;
  };
  for (let r = rows - 2; r >= 0; r--) {
    for (let c = 0; c < cols; c++) {
      if (inked(left + (c + 0.5) * COARSE, top + (r + 0.5) * COARSE)) {
        dist[r * cols + c] = 0;
        continue;
      }
      // One row back towards the sun.
      const from = c - lean;
      const i = Math.floor(from);
      const at = (k: number) => (k < 0 || k >= cols ? far : dist[(r + 1) * cols + k]);
      dist[r * cols + c] = Math.min(far, at(i) + (at(i + 1) - at(i)) * (from - i) + step);
    }
  }
  const data = new Uint8Array(cols * rows);
  // Its rim is clear: beyond the sheet lies no shadow.
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) data[r * cols + c] = r === 0 || c === 0 || r === rows - 1 || c === cols - 1 ? 255 : Math.round((dist[r * cols + c] / far) * 255);
  return { box: { left, top, width: cols * COARSE, height: rows * COARSE }, width: cols, height: rows, data };
}
