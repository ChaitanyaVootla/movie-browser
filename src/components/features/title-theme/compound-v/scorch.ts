/** What the heat vision leaves: two molten grooves that go from white to red to black, the light on the ground, the smoke. Painted once. */
import { createRng, smoothstep } from "../kit";

/** Smooth 1D noise from a seeded table. */
function noiseLine(seed: number): (x: number) => number {
  const rng = createRng(seed);
  const table = Array.from({ length: 256 }, () => rng());
  return (x) => {
    const i = Math.floor(x);
    const f = x - i;
    const t = f * f * (3 - 2 * f);
    return table[i & 255] * (1 - t) + table[(i + 1) & 255] * t;
  };
}
type Shade = (u: number, d: number, n: number, y: number) => readonly [number, number, number, number];

function groove(canvas: HTMLCanvasElement, w: number, h: number, shade: Shade): void {
  canvas.width = Math.max(2, Math.round(w));
  canvas.height = Math.max(2, Math.round(h));
  const c = canvas.getContext("2d");
  if (!c) return;
  const img = c.createImageData(canvas.width, canvas.height);
  const [wander, fine, width] = [noiseLine(5), noiseLine(6), noiseLine(7)];
  const unit = canvas.height / 26;
  for (let x = 0; x < canvas.width; x++) {
    const s = x / unit;
    const u = x / canvas.width;
    const ends = smoothstep(0, 0.05, u) * smoothstep(1, 0.9, u);
    for (let y = 0; y < canvas.height; y++) {
      const v = y / unit;
      // Two eyes, two lines; they close up towards the far end.
      const gap = 3.1 - 1.5 * u;
      const mid = 13 + (wander(s * 0.035) - 0.5) * 2 + (fine(s * 1.7) - 0.5) * 0.55;
      const wide = (0.35 + 1.5 * width(s * 0.21) * (0.55 + 0.9 * fine(s * 1.1 + 60))) * (1.2 - 0.65 * u) * ends;
      const d = Math.min(Math.abs(v - mid - gap) / (wide + 0.01), Math.abs(v - mid + gap * 0.8) / (wide * 0.8 + 0.01));
      const [r, g, b, a] = shade(u, d, fine(s * 1.9 + v * 2.7) * 0.6 + fine(s * 0.5 - v) * 0.4, (v - mid) / 13);
      const o = (y * canvas.width + x) * 4;
      img.data[o] = r;
      img.data[o + 1] = g;
      img.data[o + 2] = b;
      img.data[o + 3] = 255 * a * ends;
    }
  }
  c.putImageData(img, 0, 0);
}
/** White hot, right behind the beams. */
export const paintHot = (canvas: HTMLCanvasElement, w: number, h: number): void =>
  groove(canvas, w, h, (_u, d, n) => {
    const core = Math.exp(-d * d * 0.9);
    const halo = Math.exp(-d * 0.55) * 0.42;
    return [255, 120 * core + 60 + 80 * core * n, 30 + 190 * core * core, Math.min(1, core + halo)];
  });
/** Then red, going out unevenly. */
export const paintEmber = (canvas: HTMLCanvasElement, w: number, h: number): void =>
  groove(canvas, w, h, (u, d, n) => {
    const core = Math.exp(-d * d * 0.7) * (0.25 + 1.05 * n) * (1.05 - 0.6 * u); // the far end was hit first
    return [235, 34 + 60 * core, 8 + 10 * core, Math.min(1, core * 0.95 + Math.exp(-d * 0.6) * 0.2)];
  });
/** And the char that stays a while: ash along the lips of a black groove. */
export const paintChar = (canvas: HTMLCanvasElement, w: number, h: number): void =>
  groove(canvas, w, h, (_u, d, n) => {
    const lip = Math.exp(-((d - 1.7) ** 2) * 2.4) * (0.2 + 0.8 * n);
    const deep = Math.exp(-d * d * 0.8);
    return [96 * lip + 8, 84 * lip + 6, 78 * lip + 6, Math.min(0.92, deep * 0.9 + lip * 0.62 + Math.exp(-d * 0.5) * 0.28)];
  });

/** Blue light through the vial onto rough ground, and the vial's own contact shadow. */
export function paintPool(canvas: HTMLCanvasElement, w: number, h: number, radius: number): void {
  canvas.width = Math.max(2, Math.round(w));
  canvas.height = Math.max(2, Math.round(h));
  const c = canvas.getContext("2d");
  if (!c) return;
  const img = c.createImageData(canvas.width, canvas.height);
  const rng = createRng(76479);
  const [a1, a2, a3] = [noiseLine(11), noiseLine(12), noiseLine(13)];
  const [cx, cy] = [canvas.width / 2, canvas.height * 0.4];
  for (let y = 0; y < canvas.height; y++)
    for (let x = 0; x < canvas.width; x++) {
      const [dx, dy] = [(x - cx) / radius, ((y - cy) / radius) * 4.6];
      const r = Math.hypot(dx, dy);
      const fade = smoothstep(canvas.width / 2 / radius, 0.9, Math.abs(dx)) * smoothstep(canvas.height - 1, canvas.height * 0.62, y);
      const grit = 0.3 + 0.75 * a1(x * 0.16 + a2(y * 0.6) * 14) * a2(x * 0.31 + y * 0.5) * 1.5 + 0.3 * (rng() - 0.4);
      // Light bent by the round glass gathers in a bright crescent in front of it.
      const crescent = Math.exp(-(((r - 1.42 - 0.3 * a3(dx * 2.2 + 20)) / 0.3) ** 2)) * smoothstep(0, 1.2, dy) * 0.55;
      const light = (0.95 * Math.exp(-Math.max(0, r - 0.8) * 0.95) + crescent) * grit * fade * (y < cy - 1 ? 0.35 : 1);
      const under = smoothstep(1.12, 0.86, r);
      const o = (y * canvas.width + x) * 4;
      const l = Math.max(0, light * (1 - under * 0.9));
      img.data[o] = 30 + 90 * l * l;
      img.data[o + 1] = 104 + 110 * l;
      img.data[o + 2] = 255;
      img.data[o + 3] = 255 * Math.min(0.9, l * 0.72);
    }
  c.putImageData(img, 0, 0);
}

/** One soft curl of smoke. */
export function paintSmoke(canvas: HTMLCanvasElement): void {
  const [w, h] = [72, 120];
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d");
  if (!c) return;
  const img = c.createImageData(w, h);
  const [n1, n2, n3] = [noiseLine(21), noiseLine(22), noiseLine(23)];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = 1 - y / h;
      const mid = w * (0.5 + 0.3 * (n1(v * 4.2) - 0.5) + 0.12 * Math.sin(v * 7));
      const wide = 2.5 + 15 * v + 5 * n2(v * 6);
      const d = (x - mid) / wide;
      const torn = 0.35 + 0.9 * n3(x * 0.11 + n1(y * 0.07) * 5 + 40);
      const o = (y * w + x) * 4;
      img.data[o] = 150;
      img.data[o + 1] = 140;
      img.data[o + 2] = 138;
      img.data[o + 3] = 255 * Math.exp(-d * d * 1.5) * torn * smoothstep(0, 0.1, v) * smoothstep(1, 0.45, v) * 0.42;
    }
  c.putImageData(img, 0, 0);
}
