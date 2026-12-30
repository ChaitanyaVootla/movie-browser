/** Everything small that flies, painted once into one sheet: leaves, dust, splinters, twigs, a shadow. */
import { createRng, PAINTED_ONCE } from "../kit";

export const SHEET = 512;
const CELL = 128;
/** u, v, width, height in shares of the sheet. */
export type Cell = readonly [number, number, number, number];
const cell = (x: number, y: number, w = 1, h = 1): Cell => [(x * CELL + 1) / SHEET, (y * CELL + 1) / SHEET, (w * CELL - 2) / SHEET, (h * CELL - 2) / SHEET];
export const LEAVES: readonly Cell[] = [cell(0, 0), cell(1, 0), cell(2, 0), cell(3, 0), cell(0, 1), cell(1, 1)];
export const PUFFS: readonly Cell[] = [cell(2, 1), cell(3, 1), cell(0, 3)];
export const CHIP: Cell = cell(1, 3);
export const TWIGS: readonly Cell[] = [cell(0, 2), cell(1, 2)];
export const SPRAY: Cell = cell(2, 2, 2, 1);
export const SHADE: Cell = cell(2, 3, 2, 1);

type Ctx = CanvasRenderingContext2D;
const TURNING: readonly (readonly [string, string, string])[] = [
  ["#8f8a2c", "#5d6a22", "#b7a63c"],
  ["#a8842a", "#6f5a1e", "#c7a548"],
  ["#7d5a2b", "#4d351a", "#a07a42"],
  ["#5f6f2a", "#39491a", "#8a9440"],
  ["#93622a", "#5a3a1a", "#b98a45"],
  ["#6b5230", "#3e2f1c", "#8d724a"],
];

/** One leaf, tip up: a toothed edge, ribs, spots where it began to rot. */
function blade(c: Ctx, i: number, rng: () => number): void {
  const [mid, dark, light] = TURNING[i];
  const wide = 34 + rng() * 9;
  const teeth = 15;
  c.save();
  const side = (s: number): [number, number][] =>
    Array.from({ length: teeth * 2 + 1 }, (_, k) => {
      const t = k / (teeth * 2);
      const bulge = Math.sin(Math.PI * t ** 0.82) ** 0.86 * wide * (1 + 0.05 * Math.sin(t * 9 + i));
      return [s * (bulge * (k % 2 ? 0.93 : 1.02) + (rng() - 0.5) * 1.6), 50 - t * 104];
    });
  const [l, r] = [side(-1), side(1)];
  c.beginPath();
  c.moveTo(0, 50);
  l.forEach(([x, y]) => c.lineTo(x, y));
  r.reverse().forEach(([x, y]) => c.lineTo(x, y));
  c.closePath();
  c.save();
  c.clip();
  c.fillStyle = mid;
  c.fillRect(-64, -64, 128, 128);
  for (let k = 0; k < 60; k++) {
    const [x, y, s] = [(rng() - 0.5) * 100, (rng() - 0.5) * 118, 3 + rng() * 15];
    const g = c.createRadialGradient(x, y, 0, x, y, s);
    g.addColorStop(0, rng() < 0.55 ? dark : light);
    g.addColorStop(1, `${mid}00`);
    c.globalAlpha = 0.18 + rng() * 0.3;
    c.fillStyle = g;
    c.fillRect(x - s, y - s, s * 2, s * 2);
  }
  // Half of it is turned from the light.
  c.globalAlpha = 0.24;
  c.fillStyle = "#1a1608";
  c.fillRect(0, -64, 64, 128);
  c.lineCap = "round";
  for (let k = 0; k < 8; k++) {
    const y = 38 - k * 11;
    for (const s of [-1, 1]) {
      c.globalAlpha = 0.5;
      c.strokeStyle = light;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(0, y);
      c.quadraticCurveTo(s * wide * 0.5, y - 9, s * wide * 1.05, y - 24);
      c.stroke();
      c.globalAlpha = 0.28;
      c.strokeStyle = "#1c1509";
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(0, y + 2.5);
      c.quadraticCurveTo(s * wide * 0.5, y - 6.5, s * wide * 1.05, y - 21.5);
      c.stroke();
    }
  }
  for (let k = 0; k < 7; k++) {
    c.globalAlpha = 0.45 + rng() * 0.3;
    c.fillStyle = "#2b1d0d";
    c.beginPath();
    c.ellipse((rng() - 0.5) * wide * 1.7, (rng() - 0.5) * 88, 1 + rng() * 4, 1 + rng() * 3, rng() * 3, 0, 7);
    c.fill();
  }
  c.restore();
  c.globalAlpha = 0.8;
  c.strokeStyle = dark;
  c.lineWidth = 1.6;
  c.stroke();
  c.globalAlpha = 1;
  c.strokeStyle = light;
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(1, 62);
  c.quadraticCurveTo(-1, 20, 0, -50);
  c.stroke();
  c.restore();
}

/** Smooth noise on a small grid, 0..1. */
function clouds(rng: () => number): (x: number, y: number) => number {
  const n = 32;
  const grid = Float32Array.from({ length: n * n }, rng);
  const one = (x: number, y: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [x - i, y - j].map((t) => t * t * (3 - 2 * t));
    const g = (a: number, b: number) => grid[(((b % n) + n) % n) * n + (((a % n) + n) % n)];
    return (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy;
  };
  return (x, y) => one(x, y) * 0.5 + one(x * 2.1 + 5, y * 2.1) * 0.27 + one(x * 4.3, y * 4.3 + 9) * 0.15 + one(x * 8.7 + 3, y * 8.7) * 0.08;
}

function puff(c: Ctx, [u, v]: Cell, rng: () => number): void {
  const noise = clouds(rng);
  const img = c.createImageData(CELL, CELL);
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const [dx, dy] = [(x - 64) / 64, (y - 64) / 64];
      const n = noise(x / 21, y / 21);
      const d = Math.hypot(dx, dy) + (n - 0.5) * 0.95;
      const a = Math.min(1, Math.max(0, (0.72 - d) / 0.62));
      const rim = Math.min(1, Math.max(0, (1 - Math.hypot(dx, dy)) / 0.2));
      const lit = 0.74 + 0.4 * (noise(x / 21 + 0.25, y / 21 + 0.5) - n) * 2 - dy * 0.16;
      const i = (y * CELL + x) * 4;
      img.data[i] = 206 * lit;
      img.data[i + 1] = 190 * lit;
      img.data[i + 2] = 160 * lit;
      img.data[i + 3] = 255 * a * a * rim * (0.45 + 0.55 * n);
    }
  }
  c.putImageData(img, Math.round(u * SHEET - 1), Math.round(v * SHEET - 1));
}

/** A bit of dead wood along x, thick end left; dark, with the light on its upper side. */
function stick(c: Ctx, long: number, thick: number, rng: () => number): [number, number][] {
  const line: [number, number][] = Array.from({ length: 9 }, (_, i) => [long * (i / 4 - 1), (rng() - 0.5) * long * 0.09 - Math.sin((i / 8) * 3) * long * 0.05]);
  const part = (from: readonly [number, number], to: readonly [number, number], w: number) => {
    for (const [color, shift, k] of [["#241a10", 0, 1], ["#5b4833", -0.16, 0.6], ["#9a8462", -0.3, 0.2]] as const) {
      c.strokeStyle = color;
      c.lineWidth = Math.max(0.8, w * k);
      c.beginPath();
      c.moveTo(from[0], from[1] + shift * w);
      c.lineTo(to[0], to[1] + shift * w);
      c.stroke();
    }
  };
  c.lineCap = "round";
  for (let i = 0; i < 8; i++) part(line[i], line[i + 1], thick * (1 - i * 0.095));
  for (const [i, side] of [[2, -1], [4, 1], [6, -1]] as const) {
    const [x, y] = line[i];
    part([x, y], [x + long * 0.2, y + side * long * (0.16 + 0.1 * rng())], thick * 0.42);
  }
  return line;
}
function twigs(c: Ctx, rng: () => number): void {
  TWIGS.forEach((_, i) => {
    c.save();
    c.translate(i * CELL + 64, 2 * CELL + 64);
    stick(c, 54, i ? 8 : 11, rng);
    c.restore();
  });
  c.save();
  c.translate(3 * CELL, 2 * CELL + 64);
  const line = stick(c, 100, 7, rng);
  for (let i = 1; i < 9; i++) {
    c.save();
    c.translate(...line[i]);
    c.rotate((i % 2 ? 1 : -1) * (0.5 + 0.7 * rng()) + (i === 8 ? 0 : 0.2) + Math.PI / 2 - 0.2);
    c.scale(0.4, 0.4);
    c.translate(0, -58);
    blade(c, Math.floor(rng() * 6), rng);
    c.restore();
  }
  c.restore();
}

export function* paintSheet(seed: number): Generator<void, HTMLCanvasElement | null, void> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SHEET;
  const c = canvas.getContext("2d", PAINTED_ONCE);
  if (!c) return null;
  const rng = createRng(seed);
  for (let i = 0; i < LEAVES.length; i++) {
    c.save();
    c.translate((i % 4) * CELL + 64, Math.floor(i / 4) * CELL + 64);
    blade(c, i, rng);
    c.restore();
    yield;
  }
  for (const p of PUFFS) {
    puff(c, p, rng);
    yield;
  }
  twigs(c, createRng(seed + 1));
  c.fillStyle = "#cbb68c";
  c.beginPath();
  c.moveTo(CELL + 10, 3 * CELL + 70);
  c.lineTo(CELL + 60, 3 * CELL + 44);
  c.lineTo(CELL + 120, 3 * CELL + 58);
  c.lineTo(CELL + 74, 3 * CELL + 82);
  c.fill();
  yield;
  // The shade of something long lying close above.
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 62);
  g.addColorStop(0, "rgba(0,0,0,1)");
  g.addColorStop(0.45, "rgba(0,0,0,0.62)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.save();
  c.translate(3 * CELL, 3 * CELL + 64);
  c.scale(2, 1);
  c.fillStyle = g;
  c.fillRect(-64, -64, 128, 128);
  c.restore();
  return canvas;
}

/** Tileable grey noise for the woodland light: r at two sizes at once. */
export function noiseTile(size: number, seed: number): Uint8Array {
  const rng = createRng(seed);
  const n = size;
  let field = Float32Array.from({ length: n * n }, () => 0);
  for (const [cells, weight] of [[8, 0.5], [16, 0.3], [32, 0.2]] as const) {
    const grid = Float32Array.from({ length: cells * cells }, rng);
    const k = n / cells;
    field = field.map((v, i) => {
      const [x, y] = [(i % n) / k, Math.floor(i / n) / k];
      const [a, b] = [Math.floor(x), Math.floor(y)];
      const [fx, fy] = [x - a, y - b].map((t) => t * t * (3 - 2 * t));
      const g = (p: number, q: number) => grid[(q % cells) * cells + (p % cells)];
      return v + weight * ((g(a, b) * (1 - fx) + g(a + 1, b) * fx) * (1 - fy) + (g(a, b + 1) * (1 - fx) + g(a + 1, b + 1) * fx) * fy);
    });
  }
  return Uint8Array.from(field, (v) => Math.round(Math.min(1, Math.max(0, v)) * 255));
}
