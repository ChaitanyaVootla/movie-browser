/** Per-pixel lit painting on small canvases: rounded parts with a colour and a relief. */
import { clamp, lerp, smoothstep } from "../kit";

export type Rgb = [number, number, number];
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function norm(v: Rgb): Rgb {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function noise(x: number, y: number): number {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [smoothstep(0, 1, x - ix), smoothstep(0, 1, y - iy)];
  return lerp(lerp(hash(ix, iy), hash(ix + 1, iy), fx), lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), fx), fy);
}
export const fbm = (x: number, y: number) => 0.52 * noise(x, y) + 0.28 * noise(x * 2.1 + 9, y * 2.1) + 0.2 * noise(x * 4.3, y * 4.3 + 5);

/** The daylight at the tunnel's mouth: from the right and above, through grass. y down. */
const KEY = norm([0.6, -0.62, 0.5]);
const HALF = norm([KEY[0], KEY[1], KEY[2] + 1]);
const KEY_COLOR: Rgb = [1.75, 1.62, 1.16];
/** The sun through the leaves, along an edge. */
const RIM_COLOR: Rgb = [1, 0.58, 0.24];
/** Soil-dark ambient, and the glow of the white letters from below. */
const AMBIENT: Rgb = [0.13, 0.115, 0.08];
export interface Surface {
  color: Rgb;
  /** Normal, z to the viewer. */
  n: Rgb;
  gloss: number;
  shade?: number;
  /** 0..1: how much light the letters throw up at it. */
  bounce?: number;
  /** Strength of the light along its edge on the picture's side. */
  backlight?: number;
}
export function lit({ color, n, gloss, shade = 1, bounce = 0, backlight = 0.13 }: Surface): Rgb {
  const m = norm(n);
  const nl = Math.max(0, m[0] * KEY[0] + m[1] * KEY[1] + m[2] * KEY[2]);
  const nh = Math.max(0, m[0] * HALF[0] + m[1] * HALF[1] + m[2] * HALF[2]);
  const edge = (1 - m[2]) ** 2.6;
  const rim = edge * Math.max(0, m[0] * 0.8 - m[1] * 0.45);
  const spec = gloss * (nh ** 48 * 1.1 + nh ** 10 * 0.045);
  const up = bounce * Math.max(0, m[1]) * 0.55;
  const glow = bounce * edge * Math.max(0, m[1] + 0.1) * 0.035; // white letters under a black body
  return [0, 1, 2].map((i) => {
    const v = (color[i] * (KEY_COLOR[i] * nl + AMBIENT[i] + up) + (spec + rim * backlight * RIM_COLOR[i] + glow) * KEY_COLOR[i]) * shade;
    return 255 * clamp(v / (1 + v * 0.3), 0, 1) ** (1 / 2.2);
  }) as Rgb;
}

/** Fills a canvas pixel by pixel. `shade(x, y, px)` works in `unit`s with the origin at (ox, oy); returns colour + alpha 0..1, or null. */
export function paintPixels(w: number, h: number, dpr: number, unit: number, ox: number, oy: number, shade: (x: number, y: number, px: number) => [number, number, number, number] | null): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(2, Math.ceil(w * dpr));
  c.height = Math.max(2, Math.ceil(h * dpr));
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  const img = ctx.createImageData(c.width, c.height);
  const px = 1 / (unit * dpr);
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      const p = shade((x + 0.5) * px - ox, (y + 0.5) * px - oy, px);
      if (!p) continue;
      const i = (y * c.width + x) * 4;
      img.data[i] = p[0];
      img.data[i + 1] = p[1];
      img.data[i + 2] = p[2];
      img.data[i + 3] = 255 * clamp(p[3], 0, 1);
    }
  ctx.putImageData(img, 0, 0);
  return c;
}
