/**
 * The title taken apart into its letters, each as a field of distances to its edge: every letter throws a shadow of
 * its own, sharp or soft. Pure but for reading the picture (`letters` below works on plain alpha).
 */
import type { Rect } from "../kit";

/** The logo is looked at this wide; distances are kept up to RANGE of these pixels, inside and outside. */
export const LOOK = 560;
export const RANGE = 24;
const INK = 110;
export const MOST_LETTERS = 14;

export interface Letter {
  /** Its box in the logo, in pixels of the looked-at size, without the soft border. */
  box: Rect;
  /** Where its field lies in the sheet, border included. */
  at: { x: number; y: number };
}
export interface Sheet {
  letters: Letter[];
  width: number;
  height: number;
  field: Uint8Array;
}

interface Piece {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  n: number;
  ids: number[];
}

/** Connected pieces of ink; the dot of an i goes with its stem. */
export function piecesOf(alpha: ArrayLike<number>, w: number, h: number): { pieces: Piece[]; label: Int32Array } {
  const label = new Int32Array(w * h);
  const pieces: Piece[] = [];
  const stack: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (alpha[i] <= INK || label[i]) continue;
    const id = pieces.length + 1;
    const p: Piece = { x0: w, y0: h, x1: 0, y1: 0, n: 0, ids: [id] };
    label[i] = id;
    stack.push(i);
    while (stack.length) {
      const j = stack.pop() ?? 0;
      const x = j % w;
      const y = (j - x) / w;
      p.n++;
      p.x0 = Math.min(p.x0, x);
      p.x1 = Math.max(p.x1, x);
      p.y0 = Math.min(p.y0, y);
      p.y1 = Math.max(p.y1, y);
      for (let k = 0; k < 9; k++) {
        const [nx, ny] = [x + (k % 3) - 1, y + Math.floor(k / 3) - 1];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const m = ny * w + nx;
        if (alpha[m] > INK && !label[m]) {
          label[m] = id;
          stack.push(m);
        }
      }
    }
    pieces.push(p);
  }
  const real = pieces.filter((p) => p.n > w * h * 0.0006);
  const whole: Piece[] = [];
  for (const p of real.sort((a, b) => b.n - a.n)) {
    const wide = p.x1 - p.x0;
    const stem = whole.find((o) => p.n < o.n * 0.5 && p.y1 <= o.y0 + 3 && o.y0 - p.y1 < h * 0.15 && (p.x0 + p.x1) / 2 > o.x0 - wide * 0.3 && (p.x0 + p.x1) / 2 < o.x1 + wide * 0.6);
    if (!stem) whole.push({ ...p, ids: [...p.ids] });
    else {
      stem.ids.push(...p.ids);
      Object.assign(stem, { x0: Math.min(stem.x0, p.x0), x1: Math.max(stem.x1, p.x1), y0: Math.min(stem.y0, p.y0), y1: Math.max(stem.y1, p.y1), n: stem.n + p.n });
    }
  }
  return { pieces: whole.slice(0, MOST_LETTERS).sort((a, b) => a.x0 - b.x0), label };
}

const FAR = 1e9;
/** Squared distances along one line (Felzenszwalb and Huttenlocher). */
function line(f: Float64Array, n: number, v: Int32Array, z: Float64Array, out: Float64Array): void {
  let k = 0;
  v[0] = 0;
  z[0] = -FAR;
  z[1] = FAR;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    v[++k] = q;
    z[k] = s;
    z[k + 1] = FAR;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    out[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
}

/** Distance of every pixel to the nearest one that is set. */
export function distances(set: Uint8Array, w: number, h: number): Float64Array {
  const d = new Float64Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = set[i] ? 0 : 1e6;
  const n = Math.max(w, h);
  const [f, out, z, v] = [new Float64Array(n), new Float64Array(n), new Float64Array(n + 1), new Int32Array(n)];
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = d[y * w + x];
    line(f, h, v, z, out);
    for (let y = 0; y < h; y++) d[y * w + x] = out[y];
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = d[y * w + x];
    line(f, w, v, z, out);
    for (let x = 0; x < w; x++) d[y * w + x] = Math.sqrt(out[x]);
  }
  return d;
}

/** The sheet of all letters, one after the other so that it can be done in slices. */
export function* sheetOf(alpha: ArrayLike<number>, w: number, h: number): Generator<void, Sheet, void> {
  const { pieces, label } = piecesOf(alpha, w, h);
  yield;
  const border = RANGE;
  const wide = 1024;
  let [x, y, row] = [0, 0, 0];
  const letters: Letter[] = pieces.map((p) => {
    const [bw, bh] = [p.x1 - p.x0 + 1 + 2 * border, p.y1 - p.y0 + 1 + 2 * border];
    if (x + bw > wide) [x, y, row] = [0, y + row, 0];
    const at = { x, y };
    x += bw;
    row = Math.max(row, bh);
    return { box: { left: p.x0, top: p.y0, width: p.x1 - p.x0 + 1, height: p.y1 - p.y0 + 1 }, at };
  });
  const height = Math.max(1, y + row);
  const field = new Uint8Array(wide * height);
  for (const [i, l] of letters.entries()) {
    const [bw, bh] = [l.box.width + 2 * border, l.box.height + 2 * border];
    const [inside, outside] = [new Uint8Array(bw * bh), new Uint8Array(bw * bh)];
    for (let r = 0; r < bh; r++) {
      for (let c = 0; c < bw; c++) {
        const [px, py] = [l.box.left + c - border, l.box.top + r - border];
        const mine = px >= 0 && py >= 0 && px < w && py < h && pieces[i].ids.includes(label[py * w + px]);
        (mine ? inside : outside)[r * bw + c] = 1;
      }
    }
    const [toInk, toAir] = [distances(inside, bw, bh), distances(outside, bw, bh)];
    for (let r = 0; r < bh; r++) {
      for (let c = 0; c < bw; c++) {
        const k = r * bw + c;
        const d = inside[k] ? toAir[k] - 0.5 : 0.5 - toInk[k];
        field[(l.at.y + r) * wide + l.at.x + c] = Math.max(0, Math.min(255, Math.round(128 + (d / RANGE) * 127)));
      }
    }
    yield;
  }
  return { letters, width: wide, height, field };
}
