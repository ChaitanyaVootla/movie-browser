/**
 * The logo cut into flakes: a square grid laid over the letter map, one cell
 * per (grid square, letter) that has pixels there. A cell is what turns to ash
 * (one flake) and what is cleared from, or put back into, its letter's bitmap.
 * Each cell knows its letter, its colour, how deep it sits inside the letter
 * (edges fray first) and whether its top is open (where a hand lifts flakes).
 *
 * Pure: RGBA bytes + labels in, typed arrays out.
 */

/** Mean alpha (0..255) under which a cell is empty. */
const CELL_FLOOR = 10;
const MAX_CELL = 9;

export const FLAG_TOP = 1;
export const FLAG_EDGE = 2;

export interface Cells {
  count: number;
  /** Grid square side, px (device px of the logo bitmap). */
  size: number;
  /** Top-left of the cell's square, bitmap px. */
  x: Int16Array;
  y: Int16Array;
  letter: Uint16Array;
  r: Uint8Array;
  g: Uint8Array;
  b: Uint8Array;
  /** Mean alpha over the square, 0..255. */
  a: Uint8Array;
  /** Squares to the letter's outside (0 = on its edge), capped at 255. */
  depth: Uint8Array;
  flags: Uint8Array;
  /** Cells are grouped by letter: letter k owns [start[k], start[k + 1]). */
  start: Int32Array;
  /** Deepest cell per letter (at least 1). */
  maxDepth: Uint8Array;
}

interface Acc {
  letter: number;
  r: number;
  g: number;
  b: number;
  a: number;
  n: number;
}

/** Cell size: the smallest square (from `min`) whose cell count fits `cap`. */
export function chooseCellSize(
  labels: Int32Array,
  data: Uint8ClampedArray,
  w: number,
  h: number,
  cap: number,
  min = 2
): number {
  for (let size = Math.max(1, min); size < MAX_CELL; size += 1) {
    if (countCells(labels, data, w, h, size) <= cap) return size;
  }
  return MAX_CELL;
}

function countCells(labels: Int32Array, data: Uint8ClampedArray, w: number, h: number, size: number): number {
  let n = 0;
  // A square rarely holds more than two letters; four slots, the rest pooled.
  const ids = new Int32Array(4);
  const sums = new Float64Array(4);
  const floor = CELL_FLOOR * size * size;
  for (let cy = 0; cy < h; cy += size) {
    for (let cx = 0; cx < w; cx += size) {
      let used = 0;
      for (let y = cy; y < Math.min(h, cy + size); y += 1) {
        for (let x = cx; x < Math.min(w, cx + size); x += 1) {
          const p = y * w + x;
          const k = labels[p];
          if (k < 0) continue;
          let s = 0;
          while (s < used && ids[s] !== k) s += 1;
          if (s === used) {
            if (used === 4) s = 3;
            else {
              ids[used] = k;
              sums[used] = 0;
              used += 1;
            }
          }
          sums[s] += data[p * 4 + 3];
        }
      }
      for (let s = 0; s < used; s += 1) if (sums[s] > floor) n += 1;
    }
  }
  return n;
}

export function buildCells(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  labels: Int32Array,
  letterCount: number,
  size: number
): Cells {
  const gw = Math.ceil(w / size);
  const gh = Math.ceil(h / size);
  // The dominant letter of each grid square, for depth and open tops.
  const dominant = new Int32Array(gw * gh).fill(-1);
  const found: (Acc & { gx: number; gy: number })[] = [];
  const acc = new Map<number, Acc>();
  for (let gy = 0; gy < gh; gy += 1) {
    for (let gx = 0; gx < gw; gx += 1) {
      acc.clear();
      const x0 = gx * size;
      const y0 = gy * size;
      for (let y = y0; y < Math.min(h, y0 + size); y += 1) {
        for (let x = x0; x < Math.min(w, x0 + size); x += 1) {
          const p = y * w + x;
          const k = labels[p];
          if (k < 0) continue;
          const alpha = data[p * 4 + 3];
          let e = acc.get(k);
          if (!e) {
            e = { letter: k, r: 0, g: 0, b: 0, a: 0, n: 0 };
            acc.set(k, e);
          }
          e.r += data[p * 4] * alpha;
          e.g += data[p * 4 + 1] * alpha;
          e.b += data[p * 4 + 2] * alpha;
          e.a += alpha;
          e.n += 1;
        }
      }
      let best = -1;
      let bestA = 0;
      for (const e of acc.values()) {
        if (e.a / (size * size) <= CELL_FLOOR) continue;
        found.push({ ...e, gx, gy });
        if (e.a > bestA) {
          bestA = e.a;
          best = e.letter;
        }
      }
      dominant[gy * gw + gx] = best;
    }
  }

  // Depth: squares to the nearest square that is not this letter (4-neighbour BFS).
  const depthGrid = new Uint8Array(gw * gh).fill(255);
  let frontier: number[] = [];
  for (let q = 0; q < gw * gh; q += 1) {
    const k = dominant[q];
    if (k < 0) continue;
    const gx = q % gw;
    const gy = (q - gx) / gw;
    const open =
      gx === 0 ||
      gy === 0 ||
      gx === gw - 1 ||
      gy === gh - 1 ||
      dominant[q - 1] !== k ||
      dominant[q + 1] !== k ||
      dominant[q - gw] !== k ||
      dominant[q + gw] !== k;
    if (open) {
      depthGrid[q] = 0;
      frontier.push(q);
    }
  }
  for (let d = 1; frontier.length && d < 255; d += 1) {
    const next: number[] = [];
    for (const q of frontier) {
      const gx = q % gw;
      const k = dominant[q];
      const visit = (n: number) => {
        if (dominant[n] === k && depthGrid[n] === 255) {
          depthGrid[n] = d;
          next.push(n);
        }
      };
      if (gx > 0) visit(q - 1);
      if (gx < gw - 1) visit(q + 1);
      if (q >= gw) visit(q - gw);
      if (q + gw < gw * gh) visit(q + gw);
    }
    frontier = next;
  }

  // Group by letter, keep grid order inside a letter.
  found.sort((p, q) => p.letter - q.letter);
  const count = found.length;
  const cells: Cells = {
    count,
    size,
    x: new Int16Array(count),
    y: new Int16Array(count),
    letter: new Uint16Array(count),
    r: new Uint8Array(count),
    g: new Uint8Array(count),
    b: new Uint8Array(count),
    a: new Uint8Array(count),
    depth: new Uint8Array(count),
    flags: new Uint8Array(count),
    start: new Int32Array(letterCount + 1),
    maxDepth: new Uint8Array(letterCount).fill(1),
  };
  for (let i = 0; i < count; i += 1) {
    const e = found[i];
    const q = e.gy * gw + e.gx;
    const own = dominant[q] === e.letter;
    cells.x[i] = e.gx * size;
    cells.y[i] = e.gy * size;
    cells.letter[i] = e.letter;
    cells.r[i] = Math.round(e.r / Math.max(1, e.a));
    cells.g[i] = Math.round(e.g / Math.max(1, e.a));
    cells.b[i] = Math.round(e.b / Math.max(1, e.a));
    cells.a[i] = Math.min(255, Math.round(e.a / (size * size)));
    const depth = own ? depthGrid[q] : 0;
    cells.depth[i] = depth;
    const topOpen = !own || e.gy === 0 || dominant[q - gw] !== e.letter;
    cells.flags[i] = (topOpen ? FLAG_TOP : 0) | (depth === 0 ? FLAG_EDGE : 0);
    if (depth > cells.maxDepth[e.letter]) cells.maxDepth[e.letter] = depth;
  }
  let k = 0;
  for (let i = 0; i <= count; i += 1) {
    const letter = i < count ? cells.letter[i] : letterCount;
    while (k <= letter && k <= letterCount) cells.start[k++] = i;
  }
  while (k <= letterCount) cells.start[k++] = count;
  return cells;
}
