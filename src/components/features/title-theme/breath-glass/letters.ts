/** The title as paint on the glass: where its letters are, what is close to them, and the outside light on them. */
import { readAlpha, type Rect } from "../kit";
import { boxBlur } from "./stage";

export interface Letters {
  /** Paint here (pane px)? */
  at: (x: number, y: number) => boolean;
  /** 0..1: how close a letter is. */
  near: (x: number, y: number) => number;
}

export const NO_LETTERS: Letters = { at: () => false, near: () => 0 };

const CELL = 4;
const ROOM = 28;

/** `alpha` is the logo at `w` x `h`, lying on `ink`. */
export function lettersFrom(alpha: ArrayLike<number>, w: number, h: number, ink: Rect): Letters {
  const gw = Math.ceil((ink.width + ROOM * 2) / CELL);
  const gh = Math.ceil((ink.height + ROOM * 2) / CELL);
  let field = new Float32Array(gw * gh);
  const [kx, ky] = [w / ink.width, h / ink.height];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = Math.floor((y / ky + ROOM) / CELL) * gw + Math.floor((x / kx + ROOM) / CELL);
      field[i] += alpha[y * w + x] / 255 / (kx * ky * CELL * CELL);
    }
  }
  for (let pass = 0; pass < 2; pass++) for (const [dx, dy] of [[1, 0], [0, 1]]) field = boxBlur(field, gw, gh, dx, dy, 1);
  return {
    at: (x, y) => {
      const [px, py] = [Math.round((x - ink.left) * kx), Math.round((y - ink.top) * ky)];
      return px >= 0 && py >= 0 && px < w && py < h && alpha[py * w + px] > 110;
    },
    near: (x, y) => {
      const [gx, gy] = [(x - ink.left + ROOM) / CELL - 0.5, (y - ink.top + ROOM) / CELL - 0.5];
      const [i, j] = [Math.floor(gx), Math.floor(gy)];
      if (i < 0 || j < 0 || i >= gw - 1 || j >= gh - 1) return 0;
      const [fx, fy] = [gx - i, gy - j];
      const v = (a: number, b: number) => field[(j + b) * gw + i + a];
      return Math.min(1, 3 * ((v(0, 0) * (1 - fx) + v(1, 0) * fx) * (1 - fy) + (v(0, 1) * (1 - fx) + v(1, 1) * fx) * fy));
    },
  };
}

/**
 * The letters are white paint: their bodies stand a little in our own dark, their edges towards the fog
 * catch its light. Drawn as shade over the logo, once; the logo itself stays the page's.
 */
export function paintSign(canvas: HTMLCanvasElement, logo: HTMLImageElement, ink: Rect, ratio: number): void {
  const w = Math.max(1, Math.round(ink.width * ratio));
  const h = Math.max(1, Math.round(ink.height * ratio));
  const alpha = readAlpha(logo, w, h);
  canvas.width = w;
  canvas.height = h;
  Object.assign(canvas.style, { left: `${ink.left}px`, top: `${ink.top}px`, width: `${ink.width}px`, height: `${ink.height}px` });
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!alpha || !ctx) return;
  const image = ctx.createImageData(w, h);
  const far = Math.max(1, Math.round(1.1 * ratio));
  const get = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : alpha[y * w + x]);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = alpha[y * w + x];
      if (a < 4) continue;
      // Towards the light there is no paint: this is the lit edge.
      const lit = 1 - Math.max(get(x + far, y), get(x + far, y - far) * 0.9, get(x, y - far) * 0.6) / 255;
      const body = 0.3 - 0.12 * (x / w) + 0.06 * (y / h);
      const i = (y * w + x) * 4;
      image.data[i] = 14;
      image.data[i + 1] = 28;
      image.data[i + 2] = 42;
      image.data[i + 3] = a * body * (1 - 0.92 * Math.min(1, lit * 1.25));
    }
  }
  ctx.putImageData(image, 0, 0);
}
