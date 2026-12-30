/** Pure: from the logo's letters to rubber ones: the grid each one bends on, the skin drawn over it, and where it can be hit. */
import { fieldAt, fieldOf, insideLoops, REACH, type Field, type Shape } from "./outline";
import type { Grab, Lattice } from "./body";

/** A cell's size, about. */
const CELL = 7.4;
/** Texels of the distance picture per unit. */
export const FINE = 2;
const PAD = 3;
/** Height of a row of feelers. */
export const ROW = 8;

/** A point in the rubber: the cell it is in and where. */
export interface Pin {
  nodes: [number, number, number, number];
  u: number;
  v: number;
}
export interface Letter {
  /** Left, top, right at rest (the ground is 0). */
  left: number;
  top: number;
  right: number;
  lattice: Lattice;
  field: Field;
  /** The outermost points row by row from the ground up; null where the row is empty. */
  rights: (Pin | null)[];
  lefts: (Pin | null)[];
  /** The parts that touch the ground, from left to right. */
  soles: [number, number][];
  /** Highest ink of every column from `left` on. */
  crown: Float32Array;
  shape: Shape;
  pin: (x: number, y: number) => Pin;
}

/** Shapes come in logo pixels; the ground is laid under the lowest ink. */
export function groundedShapes(shapes: readonly Shape[]): Shape[] {
  const foot = Math.max(...shapes.map((s) => s.box[3]));
  return shapes.map((s) => {
    // Every letter stands: the round ones reach a hair lower than the flat ones.
    const drop = s.box[3] > foot - 3 ? s.box[3] : foot;
    return {
      box: [s.box[0], s.box[1] - drop, s.box[2], s.box[3] - drop],
      loops: s.loops.map((l) => l.map((v, i) => (i % 2 ? v - drop : v))),
    };
  });
}

export function letterOf(shape: Shape): Letter {
  const field = fieldOf(shape, FINE, PAD);
  const [left, top, right] = shape.box;
  const [width, height] = [right - left, -top];
  const nx = Math.max(2, Math.round(width / CELL));
  const ny = Math.max(3, Math.round(height / CELL));
  const [hx, hy] = [width / nx, height / ny];
  const ink = (x: number, y: number) => fieldAt(field, x, y) > 0;
  const fills = new Float64Array(nx * ny);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      let hit = 0;
      for (let b = 0; b < 6; b++) for (let a = 0; a < 6; a++) if (ink(left + (i + (a + 0.5) / 6) * hx, top + (j + (b + 0.5) / 6) * hy)) hit++;
      fills[j * nx + i] = hit / 36;
    }
  }
  const lives = (i: number, j: number) => i >= 0 && j >= 0 && i < nx && j < ny && fills[j * nx + i] > 0.12;
  const ids = new Int32Array((nx + 1) * (ny + 1)).fill(-1);
  const [xs, ys]: number[][] = [[], []];
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      if (!lives(i, j) && !lives(i - 1, j) && !lives(i, j - 1) && !lives(i - 1, j - 1)) continue;
      ids[j * (nx + 1) + i] = xs.length;
      xs.push(left + i * hx);
      ys.push(top + j * hy);
    }
  }
  const node = (i: number, j: number) => ids[j * (nx + 1) + i];
  const [cells, fill, stiff]: number[][] = [[], [], []];
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      if (!lives(i, j)) continue;
      cells.push(node(i, j), node(i + 1, j), node(i + 1, j + 1), node(i, j + 1));
      fill.push(Math.max(0.3, fills[j * nx + i]));
      // Free ends have little rubber round them and are softer: they swing on when the stem is still.
      let [round, all] = [0, 0];
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) [round, all] = [round + (lives(i + a, j + b) ? fills[(j + b) * nx + i + a] : 0), all + 1];
      const near = round / all;
      stiff.push(0.4 + 0.6 * Math.min(1, Math.max(0, (near - 0.24) / 0.26)));
    }
  }
  const feet: number[] = [];
  xs.forEach((_, i) => ys[i] > -0.01 && feet.push(i));
  // A letter on one narrow toe would swing about it like a mast: it is held a little higher up as well.
  const base = fills.slice((ny - 1) * nx).reduce((a, b) => a + b, 0) * hx;
  if (base < 11) xs.forEach((_, i) => ys[i] > -hy - 0.01 && ys[i] < -0.01 && xs[i] >= xs[feet[0]] - 0.01 && xs[i] <= xs[feet[feet.length - 1]] + 0.01 && feet.push(i));
  const lattice: Lattice = {
    x: Float64Array.from(xs), y: Float64Array.from(ys), cells: Uint16Array.from(cells),
    fill: Float64Array.from(fill), stiff: Float64Array.from(stiff), hx, hy, feet: Uint16Array.from(feet),
  };
  const pin = (x: number, y: number): Pin => {
    const [a, b] = [(x - left) / hx, (y - top) / hy];
    let [bi, bj, best] = [0, 0, Infinity];
    const [i0, j0] = [Math.floor(a), Math.floor(b)];
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        if (!lives(i, j)) continue;
        const d = Math.hypot(Math.max(i - a, 0, a - i - 1), Math.max(j - b, 0, b - j - 1)) + (i === i0 && j === j0 ? -1 : 0);
        if (d < best) [bi, bj, best] = [i, j, d];
      }
    }
    return { nodes: [node(bi, bj), node(bi + 1, bj), node(bi + 1, bj + 1), node(bi, bj + 1)], u: a - bi, v: b - bj };
  };
  const rows = Math.ceil(height / ROW);
  const [lefts, rights]: (Pin | null)[][] = [[], []];
  const soles: [number, number][] = [];
  for (let r = 0; r < rows; r++) {
    const y = -(r + 0.5) * ROW;
    let [a, b] = [Infinity, -Infinity];
    for (let x = left; x <= right; x += 0.5) if (ink(x, y)) [a, b] = [Math.min(a, x), Math.max(b, x)];
    lefts.push(a < b ? pin(a, y) : null);
    rights.push(a < b ? pin(b, y) : null);
  }
  for (let x = left - 1, open = false; x <= right + 1; x += 0.5) {
    const on = ink(x, -1.6);
    if (on && !open) soles.push([x, x]);
    else if (on) soles[soles.length - 1][1] = x;
    open = on;
  }
  const crown = Float32Array.from({ length: Math.ceil(width) }, (_, i) => {
    let y = top;
    while (y < 0 && !ink(left + i + 0.5, y)) y += 0.5;
    return y;
  });
  return { left, top, right, lattice, field, lefts, rights, soles, crown, shape, pin };
}

/** What a hand takes hold of: the point of the letter at rest that lies under it now. */
export function grabAt(l: Lattice, bx: ArrayLike<number>, by: ArrayLike<number>, x: number, y: number): Grab {
  let near = 0;
  for (let i = 0; i < bx.length; i++) if (Math.hypot(bx[i] - x, by[i] - y) < Math.hypot(bx[near] - x, by[near] - y)) near = i;
  return { x, y, ox: l.x[near] + x - bx[near], oy: l.y[near] + y - by[near] };
}

export const pinX = (p: Pin, x: ArrayLike<number>): number => (x[p.nodes[0]] * (1 - p.u) + x[p.nodes[1]] * p.u) * (1 - p.v) + (x[p.nodes[3]] * (1 - p.u) + x[p.nodes[2]] * p.u) * p.v;

/** Floats per corner of the skin: x, y, outward normal (shorter in a corner, where little light comes), place in the cell, side (0 front, 1 back), kind (0 face, 1 edge), letter. */
export const SKIN_FLOATS = 9;
export interface Skin {
  floats: Float32Array<ArrayBuffer>;
  nodes: Uint16Array<ArrayBuffer>;
  index: Uint16Array<ArrayBuffer>;
  /** First index and count of every letter: its sides first, then its face. */
  ranges: [number, number][];
  /** Node number a letter's nodes begin with. */
  starts: number[];
  total: number;
}

/** How finely a cell's face is cut: it bends within itself. */
const FACE = 3;

/** How open the side of a letter is: 1 on a free edge, less in a corner or between two arms. */
function openAt(l: Letter, x: number, y: number, nx: number, ny: number): number {
  let [free, all] = [0, 0];
  for (const turn of [-1.1, -0.55, 0, 0.55, 1.1]) {
    const [co, si] = [Math.cos(turn), Math.sin(turn)];
    for (const far of [3, 6, 10]) {
      all += 1 / far;
      if (fieldAt(l.field, x + (nx * co - ny * si) * far, y + (nx * si + ny * co) * far) <= 0) free += 1 / far;
    }
  }
  return 0.25 + (0.75 * free) / all;
}

/** One mesh for the whole title. */
export function skinOf(letters: readonly Letter[]): Skin {
  const [floats, nodes, index]: number[][] = [[], [], []];
  const ranges: [number, number][] = [];
  const starts: number[] = [];
  let start = 0;
  let count = 0;
  const corner = (k: number, p: Pin, x: number, y: number, nx: number, ny: number, side: number, kind: number) => {
    floats.push(x, y, nx, ny, p.u, p.v, side, kind, k);
    for (const i of p.nodes) nodes.push(i + starts[k]);
    return count++;
  };
  letters.forEach((l, k) => {
    starts.push(start);
    const from = index.length;
    for (const loop of l.shape.loops) {
      const pts: number[] = [];
      for (let i = 0; i < loop.length; i += 2) {
        const [x0, y0, x1, y1] = [loop[i], loop[i + 1], loop[(i + 2) % loop.length], loop[(i + 3) % loop.length]];
        const parts = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4.5));
        for (let s = 0; s < parts; s++) pts.push(x0 + ((x1 - x0) * s) / parts, y0 + ((y1 - y0) * s) / parts);
      }
      const n = pts.length / 2;
      // Outward: away from the ink.
      const [ax, ay, bx, by] = [pts[0], pts[1], pts[2], pts[3]];
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const flip = insideLoops(l.shape.loops, (ax + bx) / 2 + ((by - ay) / len) * 0.4, (ay + by) / 2 - ((bx - ax) / len) * 0.4) ? -1 : 1;
      const pins = Array.from({ length: n }, (_, i) => l.pin(pts[i * 2], pts[i * 2 + 1]));
      // The side begins a little under the face, or a dark hair shows between the two.
      const under = Array.from({ length: n }, (_, i): [number, number] => {
        const [h, j] = [((i + n - 1) % n) * 2, ((i + 1) % n) * 2];
        const [tx, ty] = [pts[j] - pts[h], pts[j + 1] - pts[h + 1]];
        const d = (Math.hypot(tx, ty) || 1) / 0.95;
        return [pts[i * 2] - (ty / d) * flip, pts[i * 2 + 1] + (tx / d) * flip];
      });
      const tucked = under.map(([x, y]) => l.pin(x, y));
      const flat = Array.from({ length: n }, (_, i): [number, number] => {
        const j = ((i + 1) % n) * 2;
        const [tx, ty] = [pts[j] - pts[i * 2], pts[j + 1] - pts[i * 2 + 1]];
        const d = Math.hypot(tx, ty) || 1;
        return [(ty / d) * flip, (-tx / d) * flip];
      });
      // Round where the outline is round: neighbours share their normal unless there is a real corner.
      const soft = (i: number, other: number, at: number): [number, number] => {
        const [a, b] = [flat[i], flat[(other + n) % n]];
        const [x, y] = a[0] * b[0] + a[1] * b[1] > 0.6 ? [a[0] + b[0], a[1] + b[1]] : a;
        const d = Math.hypot(x, y) / openAt(l, pts[at * 2], pts[at * 2 + 1], a[0], a[1]);
        return [x / d, y / d];
      };
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const [m0, m1] = [soft(i, i - 1, i), soft(i, i + 1, j)];
        const a = corner(k, tucked[i], ...under[i], ...m0, 0, 1);
        const b = corner(k, tucked[j], ...under[j], ...m1, 0, 1);
        const c = corner(k, pins[j], pts[j * 2], pts[j * 2 + 1], ...m1, 1, 1);
        const e = corner(k, pins[i], pts[i * 2], pts[i * 2 + 1], ...m0, 1, 1);
        index.push(a, b, c, a, c, e);
      }
    }
    const { cells, x, y, hx, hy } = l.lattice;
    const has = new Set<string>();
    const name = (cx: number, cy: number) => `${Math.round(cx / hx * 2)},${Math.round(cy / hy * 2)}`;
    const cell = (p: Pin["nodes"], du: number, dv: number) => {
      const [ox, oy] = [x[p[0]], y[p[0]]];
      const grid: number[] = [];
      const w = FACE + 1;
      for (let b = 0; b < w; b++) for (let a = 0; a < w; a++) {
        const [u, v] = [du + a / FACE, dv + b / FACE];
        grid.push(corner(k, { nodes: p, u, v }, ox + u * hx, oy + v * hy, 0, 0, 0, 0));
      }
      for (let b = 0; b < FACE; b++) for (let a = 0; a < FACE; a++) {
        const g = b * w + a;
        index.push(grid[g], grid[g + 1], grid[g + 1 + w], grid[g], grid[g + 1 + w], grid[g + w]);
      }
    };
    const all: Pin["nodes"][] = [];
    for (let c = 0; c < cells.length; c += 4) {
      const p: Pin["nodes"] = [cells[c], cells[c + 1], cells[c + 2], cells[c + 3]];
      all.push(p);
      has.add(name(x[p[0]], y[p[0]]));
    }
    for (const p of all) cell(p, 0, 0);
    // The skin's soft rim, and ink in corners too small for a cell of their own, hang on to the nearest one.
    for (const p of all) {
      for (const [du, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [cx, cy] = [x[p[0]] + du * hx, y[p[0]] + dv * hy];
        if (has.has(name(cx, cy))) continue;
        let near = -REACH;
        for (let b = 0; b <= 6; b++) for (let a = 0; a <= 6; a++) near = Math.max(near, fieldAt(l.field, cx + (a / 6) * hx, cy + (b / 6) * hy));
        if (near < -1) continue;
        has.add(name(cx, cy));
        cell(p, du, dv);
      }
    }
    ranges.push([from, index.length - from]);
    start += l.lattice.x.length;
  });
  return { floats: Float32Array.from(floats), nodes: Uint16Array.from(nodes), index: Uint16Array.from(index), ranges, starts, total: start };
}
