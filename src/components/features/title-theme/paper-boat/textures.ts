/** Small pictures made once: the ripples (and paper fibre), and the pencil on the page. Also where the letters stand in the water. */
import type { Leg } from "./current";
import { HALF_TALL } from "./fold";
import { clamp, createRng, PAINTED_ONCE, type Rect } from "../kit";

export const NOISE_SIDE = 128;

/** Tiles in both directions. r, g = slope of a rough surface, b = its height, a = 255. */
export function rippleTexture(side = NOISE_SIDE, seed = 11): Uint8Array {
  const rng = createRng(seed);
  const h = new Float32Array(side * side);
  for (const [cells, weight] of [[8, 1], [16, 0.6], [32, 0.36], [64, 0.2]] as const) {
    const grid = Float32Array.from({ length: cells * cells }, () => rng() * 2 - 1);
    const step = side / cells;
    for (let y = 0; y < side; y++) {
      const gy = Math.floor(y / step);
      const fy = y / step - gy;
      const wy = fy * fy * (3 - 2 * fy);
      const [r0, r1] = [gy * cells, ((gy + 1) % cells) * cells];
      for (let x = 0; x < side; x++) {
        const gx = Math.floor(x / step);
        const fx = x / step - gx;
        const wx = fx * fx * (3 - 2 * fx);
        const nx = (gx + 1) % cells;
        const top = grid[r0 + gx] + (grid[r0 + nx] - grid[r0 + gx]) * wx;
        const low = grid[r1 + gx] + (grid[r1 + nx] - grid[r1 + gx]) * wx;
        h[y * side + x] += (top + (low - top) * wy) * weight;
      }
    }
  }
  const out = new Uint8Array(side * side * 4);
  const at = (x: number, y: number) => h[((y + side) % side) * side + ((x + side) % side)];
  const byte = (v: number) => clamp(Math.round(127.5 + v * 127.5), 0, 255);
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) out.set([byte((at(x + 1, y) - at(x - 1, y)) * 1.1), byte((at(x, y + 1) - at(x, y - 1)) * 1.1), byte(at(x, y) * 0.62), 255], (y * side + x) * 4);
  return out;
}

export const MARKS_WIDTH = 512;
export const MARKS_HEIGHT = Math.round(MARKS_WIDTH * HALF_TALL);

/** A child's sums in pencil, drawn by hand stroke by stroke, where the page ends up on the outside of the boat. */
export function paintMarks(): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = MARKS_WIDTH;
  canvas.height = MARKS_HEIGHT;
  const g = canvas.getContext("2d", PAINTED_ONCE);
  if (!g) return null;
  const rng = createRng(5);
  g.fillStyle = "#000";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.strokeStyle = "#fff";
  g.lineCap = "round";
  g.lineJoin = "round";
  // Digits as strokes in a 1 x 1.6 cell.
  const D: Record<string, number[][]> = {
    "1": [[0.25, 0.35, 0.6, 0.05, 0.58, 1.6]],
    "2": [[0.08, 0.4, 0.3, 0.06, 0.75, 0.1, 0.85, 0.5, 0.1, 1.55, 0.95, 1.5]],
    "3": [[0.12, 0.2, 0.6, 0.05, 0.82, 0.4, 0.4, 0.74, 0.86, 1.05, 0.6, 1.56, 0.06, 1.4]],
    "4": [[0.62, 0.05, 0.06, 1, 0.96, 0.96], [0.68, 0.6, 0.62, 1.6]],
    "5": [[0.85, 0.06, 0.25, 0.1, 0.16, 0.7, 0.75, 0.72, 0.85, 1.25, 0.4, 1.58, 0.08, 1.38]],
    "7": [[0.06, 0.12, 0.92, 0.06, 0.38, 1.6]],
    "8": [[0.5, 0.74, 0.14, 0.36, 0.52, 0.04, 0.84, 0.36, 0.5, 0.74, 0.1, 1.2, 0.5, 1.58, 0.92, 1.18, 0.5, 0.74]],
    "+": [[0.5, 0.45, 0.5, 1.25], [0.1, 0.85, 0.9, 0.85]],
    "-": [[0.1, 0.85, 0.9, 0.85]],
  };
  const write = (text: string, x: number, y: number, size: number) =>
    [...text].forEach((ch, i) => {
      const [ox, oy] = [x + i * size * 1.28 + (rng() - 0.5) * size * 0.16, y + (rng() - 0.5) * size * 0.2];
      for (const s of D[ch] ?? []) {
        g.lineWidth = size * (0.15 + rng() * 0.05);
        g.beginPath();
        g.moveTo(ox + s[0] * size, oy + s[1] * size);
        for (let k = 2; k < s.length - 2; k += 2) g.quadraticCurveTo(ox + s[k] * size, oy + s[k + 1] * size, ox + ((s[k] + s[k + 2]) / 2) * size, oy + ((s[k + 1] + s[k + 3]) / 2) * size);
        g.lineTo(ox + s[s.length - 2] * size, oy + s[s.length - 1] * size);
        g.stroke();
      }
    });
  const rule = (x0: number, y0: number, x1: number, y1: number) => {
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 3, x1, y1);
    g.stroke();
  };
  // One sum on each of the four sides that end up outside, turned as it lands there.
  const sums = [["347", "+182", "523"], ["815", "-243", "572"], ["124", "+233", "357"], ["48", "+37", "85"]];
  const [cx, cy, unit] = [canvas.width / 2, canvas.height / 2, canvas.width / 2];
  sums.forEach(([a, b, c], i) => {
    const [sx, sy] = [i % 2 ? 1 : -1, i < 2 ? 1 : -1];
    g.save();
    // The wall's middle lies between the page's edge middle and its corner fold; its top edge runs along the slope.
    g.translate(cx + sx * unit * 0.4, cy + sy * unit * 0.8);
    g.scale(-1, 1);
    g.rotate(sy > 0 ? Math.PI : 0);
    const size = 25;
    write(a.padStart(4, " "), -62, -58, size);
    write(b.padStart(4, " "), -62, -14, size);
    rule(-66, 34, 66, 31);
    write(c.padStart(4, " "), -62, 42, size);
    g.restore();
  });
  return canvas;
}

/** The letters' legs where they meet the water, from the logo's own pixels (one alpha byte a pixel of its ink box). */
export function findLegs(alpha: ArrayLike<number> | null, w: number, h: number, ink: Rect, most = 4): Leg[] {
  if (!alpha || w < 2) return [];
  const cover = new Float32Array(w);
  const [y0, y1] = [Math.floor(h * 0.84), Math.floor(h * 0.95)];
  for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) cover[x] += alpha[y * w + x] > 110 ? 1 : 0;
  const runs: [number, number][] = [];
  for (let x = 0; x < w; x++) {
    if (cover[x] < (y1 - y0) * 0.25) continue;
    const last = runs.at(-1);
    if (last && x - last[1] <= w * 0.02) last[1] = x;
    else runs.push([x, x]);
  }
  const scale = ink.width / w;
  return runs
    .filter(([a, b]) => b - a >= w * 0.012)
    .sort((p, q) => q[1] - q[0] - (p[1] - p[0]))
    .slice(0, most)
    .sort((p, q) => p[0] - q[0])
    .map(([a, b]) => ({ x: ink.left + ((a + b + 1) / 2) * scale, r: clamp(((b - a + 1) / 2) * scale, 4, ink.width * 0.12) }));
}
