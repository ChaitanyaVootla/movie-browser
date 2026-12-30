/** The trodden heap of snow the gauntlet stands in: a small height field seen from low down, painted once. */
import { clamp, smoothstep } from "../kit";

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function noise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = (x - xi) ** 2 * (3 - 2 * (x - xi));
  const v = (y - yi) ** 2 * (3 - 2 * (y - yi));
  const a = hash(xi, yi) + (hash(xi + 1, yi) - hash(xi, yi)) * u;
  const b = hash(xi, yi + 1) + (hash(xi + 1, yi + 1) - hash(xi, yi + 1)) * u;
  return a + (b - a) * v;
}
/** Rotated octaves, so no grid shows. */
function fbm(x: number, y: number, octaves = 5): number {
  let s = 0;
  let a = 0.5;
  for (let i = 0; i < octaves; i++) {
    s += a * noise(x, y);
    [x, y] = [x * 1.6 - y * 1.2 + 3.1, x * 1.2 + y * 1.6 + 7.7];
    a *= 0.5;
  }
  return s;
}
/** Height (0..1) at `u` across and `z` toward the viewer, both -1..1: a pile round the foot, clods, thin edges. */
export function snowHeight(u: number, z: number): number {
  const r = Math.hypot(u * 1.02 + 0.06, z * 0.9);
  const pile = smoothstep(1, 0.15, r) * 0.6 + 0.34 * smoothstep(0.55, 0.12, r);
  const clods = smoothstep(0.42, 0.66, fbm(u * 5 + 4, z * 2.2, 3)) * 0.5 + (fbm(u * 9, z * 4, 3) - 0.45) * 0.3;
  return Math.max(0, pile * (0.55 + clods) + clods * 0.14 * smoothstep(1.05, 0.7, r));
}
const ROWS = 44;
/** RGBA pixels, `w` x `h`: cold light from the upper left, blue in the shade. */
export function snowPixels(w: number, h: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h * 4);
  const at = (x: number, j: number) => snowHeight((x / w) * 2 - 1, (j / (ROWS - 1)) * 2 - 1);
  let last = Array.from({ length: w + 2 }, (_, x) => at(x - 1, -1));
  for (let j = 0; j < ROWS; j++) {
    const row = Array.from({ length: w + 2 }, (_, x) => at(x - 1, j));
    const z = (j / (ROWS - 1)) * 2 - 1;
    const base = h * (0.78 + 0.18 * z);
    for (let x = 0; x < w; x++) {
      const u = (x / w) * 2 - 1;
      const top = row[x + 1];
      if (top <= 0.01) continue;
      const nx = (row[x] - row[x + 2]) * w * 0.06;
      const nz = (last[x + 1] - top) * ROWS * 0.22;
      const len = Math.hypot(nx, 1, nz);
      // Light from the left and behind; the near side falls into blue shade.
      const lit = clamp((-nx * 0.66 + 0.62 + nz * 0.42) / len, 0, 1);
      const cast = 1 - 0.55 * smoothstep(0.02, 0.2, u) * smoothstep(0.62, 0.3, u) * smoothstep(-0.5, 0.2, z);
      const k = clamp(0.1 + lit * 0.95 * cast + (hash(x, j) > 0.988 ? 0.2 : 0) + (hash(x + 9, j) - 0.5) * 0.05, 0, 1);
      const y0 = Math.round(base - top * h * 0.56);
      const alpha = smoothstep(0.03, 0.26, top) * smoothstep(1, 0.62, Math.abs(u) + (fbm(u * 9, z * 4, 3) - 0.5) * 0.5) * smoothstep(1, 0.55, z);
      for (let y = Math.max(0, y0); y < Math.min(h, y0 + Math.ceil(h / ROWS) + 2); y++) {
        const i = (y * w + x) * 4;
        const a = Math.max(alpha, out[i + 3] / 255);
        out[i] += (12 + 168 * k * k ** 0.4 - out[i]) * alpha;
        out[i + 1] += (24 + 172 * k * k ** 0.3 - out[i + 1]) * alpha;
        out[i + 2] += (42 + 168 * k * k ** 0.2 - out[i + 2]) * alpha;
        out[i + 3] = 255 * a;
      }
    }
    last = row;
  }
  return out;
}
export function paintSnow(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const img = ctx.createImageData(w, h);
  img.data.set(snowPixels(w, h));
  ctx.putImageData(img, 0, 0);
}
