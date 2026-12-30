/** The title in the lacquer: how close its letters are, and the same letters in black for the moment they stand on the yellow. */
import { clamp, type Point, type Rect } from "../kit";

export type Near = (x: number, y: number) => number;
export const NOBODY_NEAR: Near = () => 0;

const CELL = 2;
const ROOM = 16;

/** 1 on a letter, fading to 0 about 11 px from it. `alpha` is the logo at `w` x `h`, lying on `ink`. */
export function nearFrom(alpha: ArrayLike<number>, w: number, h: number, ink: Rect): Near {
  const gw = Math.ceil((ink.width + ROOM * 2) / CELL);
  const gh = Math.ceil((ink.height + ROOM * 2) / CELL);
  let field = new Float32Array(gw * gh);
  const [kx, ky] = [w / ink.width, h / ink.height];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = Math.floor((y / ky + ROOM) / CELL) * gw + Math.floor((x / kx + ROOM) / CELL);
      field[i] = Math.max(field[i], alpha[y * w + x] / 255);
    }
  }
  for (let pass = 0; pass < 2; pass++) for (const step of [1, gw]) field = spread(field, step);
  return (x, y) => {
    const [gx, gy] = [(x - ink.left + ROOM) / CELL - 0.5, (y - ink.top + ROOM) / CELL - 0.5];
    const [i, j] = [Math.floor(gx), Math.floor(gy)];
    if (i < 0 || j < 0 || i >= gw - 1 || j >= gh - 1) return 0;
    const [fx, fy] = [gx - i, gy - j];
    const v = (a: number, b: number) => field[(j + b) * gw + i + a];
    return Math.min(1, 1.5 * ((v(0, 0) * (1 - fx) + v(1, 0) * fx) * (1 - fy) + (v(0, 1) * (1 - fx) + v(1, 1) * fx) * fy));
  };
}

function spread(from: Float32Array, step: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(from.length);
  for (let i = 0; i < from.length; i++) {
    let sum = 0;
    for (let k = -2; k <= 2; k++) sum += from[clamp(i + k * step, 0, from.length - 1)];
    out[i] = sum / 5;
  }
  return out;
}

/** Ways for the blade from top to bottom that touch as few letters as can be, from left to right. */
export function gapsBetween(near: Near, ink: Rect, count: number): (readonly [Point, Point])[] {
  const [y0, y1] = [ink.top - ink.height * 0.2, ink.top + ink.height * 1.02];
  const part = ink.width / count;
  return Array.from({ length: count }, (_, i) => {
    let best: readonly [Point, Point] | null = null;
    let least = Infinity;
    for (let a = -0.44; a <= 0.44; a += 0.11) {
      for (const lean of i % 2 ? [-0.2, -0.13, -0.06] : [0.2, 0.13, 0.06]) {
        const x = ink.left + part * (i + 0.5 + a);
        const [p, q] = [{ x: x + lean * (y1 - y0) * 0.5, y: y0 }, { x: x - lean * (y1 - y0) * 0.5, y: y1 }];
        let cost = Math.abs(a) * 1.2;
        for (let t = 0.1; t < 0.9; t += 0.04) cost += near(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t) ** 2;
        if (cost < least) {
          least = cost;
          best = [p, q];
        }
      }
    }
    return best ?? [{ x: ink.left, y: y0 }, { x: ink.left, y: y1 }];
  });
}

/**
 * The letters as black lacquer, for the moment they stand on the bare yellow: a hair fatter than the
 * white ones under them, with the lamp on their upper edges. What is red in the logo stays red.
 */
export function paintBlack(canvas: HTMLCanvasElement, logo: HTMLImageElement, ink: Rect, ratio: number): void {
  const pad = 2;
  const w = Math.max(1, Math.round((ink.width + pad * 2) * ratio));
  const h = Math.max(1, Math.round((ink.height + pad * 2) * ratio));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const iw = Math.max(1, Math.round(ink.width * ratio));
  const ih = Math.max(1, Math.round(ink.height * ratio));
  canvas.width = w;
  canvas.height = h;
  Object.assign(canvas.style, { left: `${ink.left - pad}px`, top: `${ink.top - pad}px`, width: `${ink.width + pad * 2}px`, height: `${ink.height + pad * 2}px` });
  if (!ctx) return;
  // Red has no green: what is left of the green channel are the white letters.
  const off = document.createElement("canvas");
  off.width = iw;
  off.height = ih;
  const small = off.getContext("2d", { willReadFrequently: true });
  if (!small) return;
  small.imageSmoothingQuality = "high";
  small.drawImage(logo, 0, 0, iw, ih);
  const pixels = small.getImageData(0, 0, iw, ih).data;
  const at = Math.round(pad * ratio);
  const white = (x: number, y: number) => {
    const [px, py] = [x - at, y - at];
    if (px < 0 || py < 0 || px >= iw || py >= ih) return 0;
    const i = (py * iw + px) * 4;
    return (pixels[i + 3] * clamp((pixels[i + 1] + pixels[i + 2] - 160) / 160, 0, 1)) / 255;
  };
  const image = ctx.createImageData(w, h);
  const far = Math.max(1, Math.round(1.3 * ratio));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = Math.max(white(x, y), white(x - 1, y), white(x + 1, y), white(x, y - 1), white(x, y + 1));
      if (a < 0.02) continue;
      const lit = Math.max(0, white(x, y) - white(x - far, y - far)) * 0.55 + Math.max(0, white(x, y) - white(x + far, y + far)) * 0.12;
      const i = (y * w + x) * 4;
      image.data[i] = 13 + lit * 190;
      image.data[i + 1] = 11 + lit * 176;
      image.data[i + 2] = 9 + lit * 130;
      image.data[i + 3] = Math.min(1, a * 1.15) * 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}
