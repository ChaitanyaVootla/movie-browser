/**
 * The letters on the drums as distance fields, 27 of them in one sheet: A to Z and a question mark. Drawn from bars and arcs in
 * the weight of the title's own type; those the title has are then taken from the logo itself. Pure.
 */

/** Faces on a drum's ring of letters: the alphabet and the question mark. */
export const RING = 27;
/** Where a drum beside the title may stop by itself: chance must not write a word there. */
export const CIPHER = "BCDGHJLMNPQRTVWXZ";
/** Texels: a letter's place in the sheet, the height of a capital in it, how far the distance is kept to either side. */
export const PLACE = 96;
export const CAPITAL = 64;
export const SPREAD = 12;
export const SHEET = { cols: 8, rows: 4, width: 8 * PLACE, height: 4 * PLACE };

type Field = (x: number, y: number) => number;
/** Half the weight of a stroke; a capital is 1 high, from y = 0 down to y = 1. */
const H = 0.103;

/** A straight stroke with square ends. */
function bar(ax: number, ay: number, bx: number, by: number, h = H): Field {
  const len = Math.hypot(bx - ax, by - ay) || 1;
  const [ux, uy] = [(bx - ax) / len, (by - ay) / len];
  return (x, y) => {
    const [px, py] = [x - (ax + bx) / 2, y - (ay + by) / 2];
    const a = Math.abs(px * ux + py * uy) - len / 2;
    const b = Math.abs(py * ux - px * uy) - h;
    return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0);
  };
}
/** Part of a ring: from angle `a` to `b` (turns, 0 = right, 0.25 = down) with straight ends, stretched sideways by `wide`. */
function arc(cx: number, cy: number, r: number, a: number, b: number, wide = 1): Field {
  const mid = (a + b) * Math.PI;
  const half = (b - a) * Math.PI;
  const [mx, my, ex, ey] = [Math.cos(mid), Math.sin(mid), Math.cos(half), Math.sin(half)];
  return (x, y) => {
    const [px, py] = [(x - cx) / wide, y - cy];
    const band = Math.abs(Math.hypot(px, py) - r) - H;
    const u = px * mx + py * my;
    const v = Math.abs(py * mx - px * my);
    const past = v * ex - u * ey;
    if (half > 3.14) return band;
    if (Math.atan2(v, u) <= half) return Math.max(band, u * ex + v * ey > 0 ? past : -9);
    const along = u * ex + v * ey;
    return Math.hypot(along - Math.max(r - H, Math.min(r + H, along)), past);
  };
}
/** A half ring to the right that two bars run into: no seam where they meet. */
const bowl = (cx: number, top: number, low: number): Field => {
  const [y, r] = [(top + low) / 2, (low - top) / 2];
  return (px, py) => (px < cx ? 9 : Math.abs(Math.hypot(px - cx, py - y) - r) - H);
};
const all = (...f: Field[]): Field => (x, y) => {
  let d = 9;
  for (const g of f) d = Math.min(d, g(x, y));
  return d;
};
/** Slanted strokes run past the capital's height and are cut there. */
const cut = (f: Field): Field => (x, y) => Math.max(f(x, y), -y, y - 1);

const T = H;
const B = 1 - H;
const O = 0.5 - H;
export const LETTERS: readonly Field[] = [
  all(cut(all(bar(-0.37, 1.1, -0.03, -0.1), bar(0.37, 1.1, 0.03, -0.1))), bar(-0.2, 0.68, 0.2, 0.68, 0.085)), // A
  all(bar(-0.27, 0, -0.27, 1), bar(-0.27, T, 0.05, T), bar(-0.27, 0.49, 0.07, 0.49), bar(-0.27, B, 0.09, B), bowl(0.01, T, 0.49), bowl(0.04, 0.49, B)), // B
  arc(0, 0.5, O, 0.125, 0.875), // C
  all(bar(-0.3, 0, -0.3, 1), bar(-0.3, T, 0, T), bar(-0.3, B, 0, B), bowl(-0.05, T, B)), // D
  all(bar(-0.24, 0, -0.24, 1), bar(-0.24, T, 0.33, T), bar(-0.24, 0.5, 0.27, 0.5), bar(-0.24, B, 0.33, B)), // E
  all(bar(-0.22, 0, -0.22, 1), bar(-0.22, T, 0.34, T), bar(-0.22, 0.51, 0.26, 0.51)),
  all(arc(0, 0.5, O, 0.1, 0.875), bar(0.05, 0.56, 0.42, 0.56), bar(0.33, 0.56, 0.33, 0.8)), // G
  all(bar(-0.3, 0, -0.3, 1), bar(0.3, 0, 0.3, 1), bar(-0.3, 0.5, 0.3, 0.5)),
  bar(0, 0, 0, 1), // I
  all(bar(0.17, 0, 0.17, 0.7), arc(-0.07, 0.657, 0.24, 0, 0.45)),
  all(bar(-0.29, 0, -0.29, 1), cut(all(bar(-0.24, 0.66, 0.36, -0.1), bar(-0.04, 0.4, 0.36, 1.1)))), // K
  all(bar(-0.2, 0, -0.2, 1), bar(-0.2, B, 0.33, B)),
  all(bar(-0.41, 0, -0.41, 1), bar(0.41, 0, 0.41, 1), cut(all(bar(-0.43, -0.1, 0, 0.8), bar(0.43, -0.1, 0, 0.8)))), // M
  all(bar(-0.31, 0, -0.31, 1), bar(0.31, 0, 0.31, 1), cut(bar(-0.36, -0.1, 0.36, 1.1))),
  arc(0, 0.5, O, 0, 1), // O
  all(bar(-0.26, 0, -0.26, 1), bar(-0.26, T, 0.11, T), bar(-0.26, 0.56, 0.11, 0.56), bowl(0.06, T, 0.56)), // P
  all(arc(0, 0.5, O, 0, 1), cut(bar(0.1, 0.62, 0.45, 1.05))), // Q
  all(bar(-0.27, 0, -0.27, 1), bar(-0.27, T, 0.11, T), bar(-0.27, 0.54, 0.11, 0.54), bowl(0.06, T, 0.54), cut(bar(0.0, 0.5, 0.33, 1.1))),
  all(arc(0, 0.5 - 0.1985, 0.1985, 0.2, 0.93, 1.3), arc(0, 0.5 + 0.1985, 0.1985, -0.3, 0.43, 1.3)), // S
  all(bar(0, 0, 0, 1), bar(-0.4, T, 0.4, T)),
  all(bar(-0.29, 0, -0.29, 0.65), bar(0.29, 0, 0.29, 0.65), arc(0, 0.607, 0.29, -0.01, 0.51)), // U
  cut(all(bar(-0.38, -0.1, -0.03, 1.1), bar(0.38, -0.1, 0.03, 1.1))),
  cut(all(bar(-0.46, -0.1, -0.24, 1.1, 0.088), bar(0, -0.1, -0.22, 1.1, 0.088), bar(0, -0.1, 0.22, 1.1, 0.088), bar(0.46, -0.1, 0.24, 1.1, 0.088))), // W
  cut(all(bar(-0.36, -0.1, 0.36, 1.1), bar(0.36, -0.1, -0.36, 1.1))),
  all(bar(0, 0.52, 0, 1), cut(all(bar(-0.38, -0.1, 0, 0.6), bar(0.38, -0.1, 0, 0.6)))), // Y
  all(bar(-0.36, T, 0.36, T), bar(-0.36, B, 0.36, B), cut(bar(0.25, 0.04, -0.25, 0.96))),
  all(arc(0, 0.285, 0.182, -0.52, 0.19, 1.2), bar(0.02, 0.44, 0.02, 0.69), bar(0.02, B - 0.012, 0.02, B + 0.012, 0.115)), // ?
];

export const ringOf = (letter: string): number => (letter === "?" ? 26 : letter.charCodeAt(0) - 65);
const place = (k: number) => ({ x: (k % SHEET.cols) * PLACE, y: Math.floor(k / SHEET.cols) * PLACE });
const keep = (d: number) => Math.round((0.5 + Math.max(-0.5, Math.min(0.5, d / (2 * SPREAD)))) * 255);

/** The whole sheet, letter by letter. */
export function* drawSheet(): Generator<void, Uint8Array, void> {
  const sheet = new Uint8Array(SHEET.width * SHEET.height).fill(255);
  for (let k = 0; k < RING; k++) {
    const o = place(k);
    const f = LETTERS[k];
    for (let j = 0; j < PLACE; j++) {
      const y = (j + 0.5 - (PLACE - CAPITAL) / 2) / CAPITAL;
      for (let i = 0; i < PLACE; i++) sheet[(o.y + j) * SHEET.width + o.x + i] = keep(f((i + 0.5 - PLACE / 2) / CAPITAL, y) * CAPITAL);
      if (j % 24 === 23) yield;
    }
  }
  return sheet;
}

/** Squared distance to the nearest zero along one line (Felzenszwalb and Huttenlocher). */
function sweep(f: Float32Array, n: number, d: Float32Array, v: Int32Array, z: Float32Array): void {
  let k = 0;
  v[0] = 0;
  z[0] = -1e20;
  z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s = 0;
    do s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = 1e20;
  }
  for (let q = 0, j = 0; q < n; q++) {
    while (z[j + 1] < q) j++;
    d[q] = (q - v[j]) ** 2 + f[v[j]];
  }
}
function distances(on: (i: number) => boolean, n: number): Float32Array {
  const g = new Float32Array(n * n);
  for (let i = 0; i < g.length; i++) g[i] = on(i) ? 0 : 1e6;
  const [f, d, v, z] = [new Float32Array(n), new Float32Array(n), new Int32Array(n), new Float32Array(n + 1)];
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) f[y] = g[y * n + x];
    sweep(f, n, d, v, z);
    for (let y = 0; y < n; y++) g[y * n + x] = d[y];
  }
  for (let y = 0; y < n; y++) {
    f.set(g.subarray(y * n, y * n + n));
    sweep(f, n, d, v, z);
    g.set(d, y * n);
  }
  return g;
}

/** How much finer than the sheet a letter of the logo is cut. */
export const FINER = 3;
/** Puts a letter of the logo (its alpha, PLACE * FINER square, drawn CAPITAL * FINER high in the middle) into the sheet. */
export function putLetter(sheet: Uint8Array, k: number, alpha: ArrayLike<number>): void {
  const n = PLACE * FINER;
  const [out, inn] = [distances((i) => alpha[i] > 127, n), distances((i) => alpha[i] <= 127, n)];
  const o = place(k);
  const mid = (FINER - 1) / 2;
  for (let j = 0; j < PLACE; j++) {
    for (let i = 0; i < PLACE; i++) {
      const at = (j * FINER + mid) * n + i * FINER + mid;
      const d = out[at] > 0 ? Math.sqrt(out[at]) - 0.5 : 0.5 - Math.sqrt(inn[at]);
      sheet[(o.y + j) * SHEET.width + o.x + i] = keep(d / FINER);
    }
  }
}

/** Where the title's letters are in the logo, in shares of it, one of each: found by its empty rows and columns. */
export function findLetters(alpha: ArrayLike<number>, w: number, h: number, title: readonly string[]): Map<string, { x: number; y: number; w: number; h: number }> | null {
  const bands = (n: number, ink: (i: number) => boolean): [number, number][] => {
    const out: [number, number][] = [];
    let from = -1;
    for (let i = 0; i <= n; i++) {
      const on = i < n && ink(i);
      if (on && from < 0) from = i;
      if (!on && from >= 0) {
        if (i - from > 2) out.push([from, i]);
        from = -1;
      }
    }
    return out;
  };
  const rows = bands(h, (y) => {
    for (let x = 0; x < w; x++) if (alpha[y * w + x] > 127) return true;
    return false;
  });
  if (rows.length !== title.length) return null;
  const found = new Map<string, { x: number; y: number; w: number; h: number }>();
  for (let r = 0; r < rows.length; r++) {
    const [top, end] = rows[r];
    const cols = bands(w, (x) => {
      for (let y = top; y < end; y++) if (alpha[y * w + x] > 127) return true;
      return false;
    });
    if (cols.length !== title[r].length) return null;
    // The larger lines last: they are cut finer.
    cols.forEach(([a, b], i) => found.set(title[r].charAt(i), { x: a, y: top, w: b - a, h: end - top }));
  }
  return found;
}
