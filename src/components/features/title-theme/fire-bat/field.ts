/**
 * How fire travels through the bat: for every cell of a coarse grid over the picture, how far the
 * flames have run to get there (along the shape, behind the man), how deep inside the shape it is,
 * and outside it how far off the fire burns. Pure.
 */
import type { Shape } from "../kit";
import { SIZE } from "./outline";

export const GRID = [160, 90] as const;
const [W, H] = GRID;
const CELL = SIZE.width / W;
/** What a full channel of the packed picture stands for (picture px). */
export const RUN = 1400;
export const DEPTH = 100;
export const OUT = 460;

export interface BatShape {
  inside: Uint8Array;
  /** The nearest cell of the bat (itself inside). */
  near: Int32Array;
  out: Float32Array;
  depth: Float32Array;
}

export function contains(shape: Shape, x: number, y: number): boolean {
  let odd = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [xi, yi] = shape[i];
    const [xj, yj] = shape[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) odd = !odd;
  }
  return odd;
}

/** Shortest ways over the grid from `seeds`, through cells `open` allows. `via` gets the seed each cell was reached from. */
function spread(seeds: readonly number[], open: (i: number) => boolean, via?: Int32Array): Float32Array {
  const far = new Float32Array(W * H).fill(Infinity);
  // Buckets of a third of a cell: near enough to sorted for a picture this soft.
  const step = CELL / 3;
  const buckets: number[][] = [[...seeds]];
  for (const s of seeds) {
    far[s] = 0;
    if (via) via[s] = s;
  }
  for (let b = 0; b < buckets.length; b++) {
    const list = buckets[b];
    for (let k = 0; list && k < list.length; k++) {
      const i = list[k];
      if (Math.floor(far[i] / step) < b) continue;
      const [x, y] = [i % W, Math.floor(i / W)];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const [nx, ny] = [x + dx, y + dy];
          const j = ny * W + nx;
          if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= W || ny >= H || !open(j)) continue;
          const d = far[i] + CELL * (dx && dy ? Math.SQRT2 : 1);
          if (d >= far[j] - 0.01) continue;
          far[j] = d;
          if (via) via[j] = via[i];
          (buckets[Math.floor(d / step)] ??= []).push(j);
        }
      }
    }
  }
  return far;
}

export function shapeOf(outline: Shape): BatShape {
  const inside = new Uint8Array(W * H);
  for (let i = 0; i < inside.length; i++) inside[i] = contains(outline, ((i % W) + 0.5) * CELL, (Math.floor(i / W) + 0.5) * CELL) ? 1 : 0;
  const cells = [...inside.keys()];
  const near = new Int32Array(W * H);
  const out = spread(cells.filter((i) => inside[i]), () => true, near);
  const depth = spread(cells.filter((i) => !inside[i]), () => true);
  return { inside, near, out, depth };
}

/** How far the fire has to run to every cell when it comes in at x, y (picture px). Outside: as far as to the nearest cell inside. */
export function runFrom(shape: BatShape, x: number, y: number): Float32Array {
  const at = Math.min(H - 1, Math.max(0, Math.floor(y / CELL))) * W + Math.min(W - 1, Math.max(0, Math.floor(x / CELL)));
  const far = spread([shape.near[at]], (i) => shape.inside[i] === 1);
  return far.map((_, i) => {
    const d = far[shape.near[i]];
    return Number.isFinite(d) ? d : RUN;
  });
}

/** RGBA: run, depth, out, 255. */
export function packField(shape: BatShape, run: Float32Array): Uint8ClampedArray {
  const px = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < run.length; i++) px.set([(run[i] / RUN) * 255, (shape.depth[i] / DEPTH) * 255, (shape.out[i] / OUT) * 255, 255], i * 4);
  return px;
}
