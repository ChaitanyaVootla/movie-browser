/** Changing decade: a torn red line runs down the set; above it is the new one, below it still the old one. */
import { between, clamp, type Rng } from "../kit";
import type { Baked } from "./bake";

type Ctx = CanvasRenderingContext2D;
export const BREAK_S = 0.26;
export const SEAM_S = 0.78;
export const TUNE_S = 1;
export const CHANGE_S = BREAK_S + SEAM_S + TUNE_S;

/** Where the line is, 0 top .. 1 bottom; it hesitates, then goes. */
export function seamAt(t: number): number {
  const k = clamp((t - BREAK_S) / SEAM_S, 0, 1);
  return k * k * (3 - 2 * k) + 0.035 * Math.sin(k * Math.PI * 5) * (1 - k);
}

/** A set with snow on its tube, `px` wide. */
export function withSnow(c: Ctx, px: number, set: Baked, snow: HTMLCanvasElement, rng: Rng, grain: number): void {
  c.clearRect(0, 0, px, px);
  c.drawImage(set.body, 0, 0, px, px);
  c.drawImage(set.beam, 0, 0, px, px);
  c.save();
  c.beginPath();
  for (const p of set.glass) c.lineTo(p.x * px, p.y * px);
  c.clip();
  const [ox, oy] = [rng() * 128, rng() * 128];
  c.imageSmoothingEnabled = false;
  const [w, h] = [128 * grain * 2.2, 128 * grain];
  for (let y = 0; y < px; y += h) for (let x = 0; x < px; x += w) c.drawImage(snow, (ox + x) % 128, (oy + y * 3) % 128, 128, 128, x, y, w, h);
  c.fillStyle = "rgba(0,0,0,0.5)";
  c.fillRect(0, rng() * px, px, px * 0.05);
  c.restore();
}

const SPARKS = ["#ffffff", "#ffd7dd", "#ff5a78", "#e8213f", "#a5122c", "#5fd6e8", "#4a55d8"];
/** One frame of the change: strips of the two pictures, thrown sideways the nearer they are to the line. */
export function drawSeam(c: Ctx, px: number, unit: number, from: HTMLCanvasElement, to: HTMLCanvasElement, at: number, top: number, bottom: number, rng: Rng): void {
  c.clearRect(0, 0, px, px);
  const line = top + (bottom - top) * at;
  const step = Math.max(2, Math.round(2.6 * unit));
  let throwX = 0;
  for (let y = 0; y < px; y += step) {
    const off = (y - line) / unit;
    if (rng() < 0.6) throwX = between(rng, -1, 1);
    const near = Math.exp(-Math.abs(off) / 17);
    const x = throwX * unit * (near * 34 + (rng() < 0.035 ? 9 : 0));
    // The edge is ragged: a few strips are already, or still, the other one.
    const isNew = off + throwX * 13 < 0;
    const src = isNew ? to : from;
    const h = Math.min(step, px - y);
    if (near > 0.12) {
      c.globalCompositeOperation = "source-over";
      c.globalAlpha = 0.5 * near;
      c.drawImage(src, 0, y, px, h, x + 7 * unit * near, y, px, h);
    }
    c.globalAlpha = 1;
    c.drawImage(src, 0, y, px, h, x, y, px, h);
  }
  // The tear itself: short streaks of red and white, like the line that splits the two of them in the picture.
  c.globalCompositeOperation = "lighter";
  const [l, r] = [px * 0.13, px * 0.87];
  for (let i = 0; i < 92; i++) {
    const g = (rng() + rng() + rng()) / 1.5 - 1;
    const y = line + g * 24 * unit;
    const w = between(rng, 0.02, 0.26) * px * (1 - Math.abs(g) * 0.6);
    const x = between(rng, l, r) - w / 2;
    c.globalAlpha = between(rng, 0.25, 0.95) * (1 - Math.abs(g) * 0.7);
    c.fillStyle = SPARKS[Math.min(SPARKS.length - 1, Math.floor((Math.abs(g) * 1.1 + rng() * 0.5) * SPARKS.length))];
    c.fillRect(x, Math.round(y / unit) * unit, w, unit * (rng() < 0.25 ? 2 : 1));
  }
  c.globalAlpha = 0.85;
  c.fillStyle = "#fff";
  let x = l;
  let y = line;
  while (x < r) {
    const w = between(rng, 4, 22) * unit;
    c.fillRect(x, y, w, unit * 1.5);
    x += w;
    y = line + between(rng, -5, 5) * unit;
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = "source-over";
}
