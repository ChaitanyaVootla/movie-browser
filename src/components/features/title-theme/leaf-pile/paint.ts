/**
 * Paints the sheet of leaves: sixteen different ones, each in its own cell, on two pictures of the same size.
 * `colour`: the upper face (sRGB) and the shape in alpha. `body`: how the surface bulges (r, g), how much light it lets
 * through (b) and its soft shadow (a). Painted once, a few milliseconds at a time.
 */
import { between, createRng, PAINTED_ONCE } from "../kit";
import { TILE, noiseTiles, type Tiles } from "./noise";
import { leafShape, type LeafShape, type P, type Species } from "./outline";

/** Cells in a row (and in a column) of the sheet. */
export const ROW = 4;
type Rgb = readonly [number, number, number];

interface Dress {
  species: Species;
  /** The blade, what is left of the green beside the veins, the dry rim, the veins themselves. */
  blade: Rgb;
  beside: Rgb;
  rim: Rgb;
  vein: Rgb;
  /** 0..1: how far the rim has dried inwards, how many spots. */
  dry: number;
  spots: number;
}

const GOLD: Rgb = [224, 164, 50];
const AMBER: Rgb = [212, 124, 36];
const RUST: Rgb = [170, 78, 32];
const RED: Rgb = [164, 50, 26];
const BARK: Rgb = [112, 68, 38];
const TAN: Rgb = [190, 146, 92];
const MOSS: Rgb = [142, 140, 56];
const STRAW: Rgb = [222, 190, 116];

const dress = (species: Species, blade: Rgb, beside: Rgb, rim: Rgb, vein: Rgb, dry: number, spots: number): Dress => ({ species, blade, beside, rim, vein, dry, spots });
export const DRESSES: readonly Dress[] = [
  dress("maple", GOLD, MOSS, RUST, STRAW, 0.45, 0.5),
  dress("maple", AMBER, GOLD, RED, STRAW, 0.5, 0.3),
  dress("maple", RUST, AMBER, BARK, TAN, 0.4, 0.6),
  dress("maple", [226, 150, 44], STRAW, AMBER, STRAW, 0.35, 0.2),
  dress("maple", TAN, STRAW, BARK, [150, 104, 60], 0.55, 0.7),
  dress("maple", RED, AMBER, [96, 38, 24], [214, 150, 76], 0.4, 0.3),
  dress("plane", [204, 146, 62], MOSS, BARK, STRAW, 0.6, 0.6),
  dress("plane", [158, 98, 48], TAN, [92, 56, 32], [196, 150, 92], 0.5, 0.5),
  dress("plane", GOLD, STRAW, RUST, [236, 206, 130], 0.4, 0.4),
  dress("plane", TAN, [204, 168, 112], BARK, [138, 94, 54], 0.4, 0.8),
  dress("beech", [190, 104, 40], AMBER, [118, 60, 30], [214, 150, 80], 0.4, 0.4),
  dress("beech", [214, 142, 48], GOLD, RUST, STRAW, 0.5, 0.3),
  dress("beech", [146, 84, 44], [176, 112, 58], [86, 50, 30], [188, 132, 80], 0.4, 0.6),
  dress("beech", [206, 158, 78], MOSS, RUST, STRAW, 0.6, 0.5),
  dress("birch", [232, 182, 62], [214, 190, 88], AMBER, STRAW, 0.4, 0.5),
  dress("birch", [206, 138, 46], GOLD, BARK, TAN, 0.5, 0.7),
];
/** How much of a cell's half one unit of leaf space takes, and where the middle of the leaf is, per species. */
const FIT: Record<Species, { unit: number; middle: number }> = {
  maple: { unit: 0.92, middle: 0.3 },
  plane: { unit: 0.94, middle: 0.34 },
  beech: { unit: 1.3, middle: 0.4 },
  birch: { unit: 1.3, middle: 0.4 },
};

export interface Sheet {
  size: number;
  colour: Uint8Array;
  body: Uint8Array;
}

type Pen = CanvasRenderingContext2D;

function pen(size: number): Pen | null {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  return c.getContext("2d", PAINTED_ONCE);
}

function trace(ctx: Pen, points: readonly P[], close: boolean): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (close) ctx.closePath();
}

/** A vein that thins out, in short strokes. */
function taper(ctx: Pen, points: readonly P[], width: number, end: number): void {
  for (let i = 0; i + 1 < points.length; i++) {
    ctx.lineWidth = width * (1 - (1 - end) * (i / (points.length - 1)));
    ctx.beginPath();
    ctx.moveTo(points[i][0], points[i][1]);
    ctx.lineTo(points[i + 1][0], points[i + 1][1]);
    ctx.stroke();
  }
}

/** Blade, veins, veins with a soft surround, and closeness to the rim, one byte each. */
function* draw(ctx: Pen, shape: LeafShape, size: number): Generator<void, { alpha: Uint8ClampedArray; lines: Uint8ClampedArray }, void> {
  const { unit, middle } = FIT[shape.species];
  const s = (size / 2) * unit;
  const toLeaf = () => ctx.setTransform(s, 0, 0, -s, size / 2, size / 2 + middle * s);
  const clear = (fill: string) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, size, size);
    toLeaf();
  };
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // Shape: white on black; the stalk counts as part of it.
  clear("#000");
  ctx.fillStyle = "#fff";
  trace(ctx, shape.rim, true);
  ctx.fill();
  ctx.strokeStyle = "#f00";
  ctx.globalCompositeOperation = "lighten";
  taper(ctx, shape.stalk, shape.species === "birch" || shape.species === "beech" ? 0.026 : 0.04, 0.85);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#000";
  for (const [x, y, r] of shape.holes) {
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const q = r * (0.7 + 0.5 * Math.abs(Math.sin(i * 2.7 + x * 40)));
      ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    ctx.fill();
  }
  yield;
  const alpha = ctx.getImageData(0, 0, size, size).data;
  yield;
  // Lines: red = the veins, green = what lies beside them, blue = how close the rim is.
  clear("#000");
  ctx.globalCompositeOperation = "lighter";
  for (const [grow, light] of [[0.2, 26], [0.13, 34], [0.075, 48], [0.035, 60]] as const) {
    ctx.strokeStyle = `rgb(0 ${light} 0)`;
    for (const v of shape.veins) taper(ctx, v.points, v.width + grow * (v.width > 0.015 ? 1 : 0.6), 0.6);
  }
  ctx.strokeStyle = "rgb(210 0 0)";
  for (const v of shape.veins) taper(ctx, v.points, Math.max(v.width * 0.9, 2.2 / size), 0.3);
  const rims: (readonly P[])[] = [shape.rim, ...shape.holes.map(([x, y, r]) => Array.from({ length: 9 }, (_, i): P => [x + Math.cos(i * 0.7) * r, y + Math.sin(i * 0.7) * r]))];
  for (const [grow, light] of [[0.42, 34], [0.28, 40], [0.17, 48], [0.09, 56], [0.035, 70]] as const) {
    ctx.strokeStyle = `rgb(0 0 ${light})`;
    ctx.lineWidth = grow;
    for (const r of rims) {
      trace(ctx, r, true);
      ctx.stroke();
    }
  }
  yield;
  return { alpha, lines: ctx.getImageData(0, 0, size, size).data };
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const step = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** The shape blurred, for the shadow it throws: a coarse box blur, twice. */
function blur(alpha: Uint8ClampedArray, size: number): Float32Array {
  const n = 48;
  const k = size / n;
  let grid = new Float32Array(n * n);
  for (let y = 0; y < size; y += 2) for (let x = 0; x < size; x += 2) grid[Math.floor(y / k) * n + Math.floor(x / k)] += (alpha[(y * size + x) * 4 + 1] / 255) * (4 / (k * k));
  for (let pass = 0; pass < 2; pass++) {
    const out = new Float32Array(n * n);
    for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) out[y * n + x] += (grid[(y + j) * n + x + i] * (i && j ? 1 : i || j ? 2 : 4)) / 16;
    grid = out;
  }
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const gy = Math.min(n - 1.001, Math.max(0, (y + 0.5) / k - 0.5));
    const y0 = Math.floor(gy);
    for (let x = 0; x < size; x++) {
      const gx = Math.min(n - 1.001, Math.max(0, (x + 0.5) / k - 0.5));
      const x0 = Math.floor(gx);
      const [fx, fy] = [gx - x0, gy - y0];
      const i = y0 * n + x0;
      out[y * size + x] = (grid[i] * (1 - fx) + grid[i + 1] * fx) * (1 - fy) + (grid[i + n] * (1 - fx) + grid[i + n + 1] * fx) * fy;
    }
  }
  return out;
}

function* paintLeaf(ctx: Pen, t: Tiles, d: Dress, cell: number, at: readonly [number, number], sheet: Sheet, rng: () => number): Generator<void, void, void> {
  const { alpha, lines } = yield* draw(ctx, leafShape(d.species, rng), cell);
  yield;
  const soft = blur(alpha, cell);
  yield;
  const [ox, oy, px, py] = [0, 0, 0, 0].map(() => Math.floor(rng() * TILE));
  const zoom = TILE / cell;
  const height = new Float32Array(cell * cell);
  const patch = between(rng, 0.62, 0.85) - d.dry * 0.12;
  const at0 = (at[1] * sheet.size + at[0]) * cell * 4;
  const wrap = TILE - 1;
  for (let y = 0; y < cell; y++) {
    for (let x = 0; x < cell; x++) {
      const i = y * cell + x;
      const [tx, ty] = [Math.floor(x * zoom), Math.floor(y * zoom)];
      const cloud = t.cloud[((ty + oy) & wrap) * TILE + ((tx + ox) & wrap)];
      const other = t.cloud[((ty * 2 + py) & wrap) * TILE + ((tx * 2 + px) & wrap)];
      const fine = t.fine[((ty + py) & wrap) * TILE + ((tx + ox) & wrap)];
      const net = t.net[((ty + ox) & wrap) * TILE + ((tx + py) & wrap)];
      const vein = lines[i * 4] / 255;
      const beside = lines[i * 4 + 1] / 255;
      const rim = lines[i * 4 + 2] / 255;
      const stalk = alpha[i * 4] > alpha[i * 4 + 1] ? (alpha[i * 4] - alpha[i * 4 + 1]) / 255 : 0;
      const toRim = step(0.3, 0.95, rim * (0.5 + d.dry) + (cloud - 0.5) * 0.9 - beside * 0.35);
      const green = step(0.25, 0.95, beside + (other - 0.5) * 0.7) * (1 - toRim * 0.8);
      const brown = Math.max(step(patch, patch + 0.1, other), step(0.5, 1, rim) * step(0.52, 0.72, cloud)) * 0.75;
      const spot = d.spots * step(0.83, 0.9, t.cloud[((ty * 4 + ox) & wrap) * TILE + ((tx * 4 + py) & wrap)]) * step(0.4, 0.6, cloud);
      const shade = 0.82 + 0.26 * fine + 0.16 * (cloud - 0.5) - 0.12 * net * (1 - vein);
      const o = at0 + (y * sheet.size + x) * 4;
      for (let c = 0; c < 3; c++) {
        let v = d.blade[c] + (d.beside[c] - d.blade[c]) * green * 0.8;
        v += (d.rim[c] - v) * toRim;
        v += ([104, 62, 34][c] - v) * brown;
        v += ([58, 32, 20][c] - v) * spot * 0.8;
        v += (d.vein[c] - v) * vein * 0.6;
        v += ([124, 66, 36][c] - v) * stalk;
        sheet.colour[o + c] = Math.min(255, v * shade);
      }
      sheet.colour[o + 3] = Math.max(alpha[i * 4], alpha[i * 4 + 1]);
      sheet.body[o + 2] = 255 * clamp01((1 - 0.62 * vein - 0.24 * net - 0.5 * brown - 0.4 * spot) * (0.75 + 0.35 * fine) * (1 - stalk));
      sheet.body[o + 3] = 255 * clamp01(soft[i] * 1.15);
      // The blade bulges between its veins and is puckered all over, more so where it has dried.
      height[i] = 1.5 * (1 - beside) ** 1.4 + (0.9 + 0.8 * d.dry) * cloud + 0.55 * other + 0.16 * fine - 0.07 * net + 0.5 * vein + stalk * 0.6;
    }
    if (y % 40 === 39) yield;
  }
  const k = (cell / 256) * 30 * 2.4;
  for (let y = 0; y < cell; y++) {
    for (let x = 0; x < cell; x++) {
      const [l, r] = [y * cell + Math.max(0, x - 1), y * cell + Math.min(cell - 1, x + 1)];
      const [u, w] = [Math.max(0, y - 1) * cell + x, Math.min(cell - 1, y + 1) * cell + x];
      const o = at0 + (y * sheet.size + x) * 4;
      sheet.body[o] = 128 + Math.max(-127, Math.min(127, (height[l] - height[r]) * k * 1.6));
      sheet.body[o + 1] = 128 + Math.max(-127, Math.min(127, (height[u] - height[w]) * k * 1.6));
    }
  }
  yield;
}

/** The whole sheet; run it with `piecemeal`. Null when the browser gives no canvas. */
export function* paintSheet(seed: number, cell: number): Generator<void, Sheet | null, void> {
  const ctx = pen(cell);
  if (!ctx) return null;
  // The first strokes and the first look at them set the canvas up: that alone is a slice.
  yield;
  ctx.fillRect(0, 0, 4, 4);
  ctx.getImageData(0, 0, 1, 1);
  yield;
  const tiles = yield* noiseTiles(seed);
  const size = cell * ROW;
  const sheet: Sheet = { size, colour: new Uint8Array(size * size * 4), body: new Uint8Array(size * size * 4) };
  const rng = createRng(seed + 77);
  for (let i = 0; i < DRESSES.length; i++) yield* paintLeaf(ctx, tiles, DRESSES[i], cell, [i % ROW, Math.floor(i / ROW)], sheet, rng);
  return sheet;
}
