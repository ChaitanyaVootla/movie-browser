/**
 * Pure: letters to knitting. Every letter is worked in level rows from its foot to its top, each row filled with whole
 * stitches from edge to edge (a real piece widens and narrows in the same way), so the outline is made of stitches and
 * nothing is cut. A stitch hangs in the one below it; the thread runs along the rows, there and back.
 */
import { deep, outward, rimOf, spansAt, type Letter } from "./shape";

/** Width of a stitch and height of a row. */
export const WIDE = 5.3;
export const HIGH = 3.9;
/** How far in from the edge a stuffed letter is round. */
export const ROUND = 8.5;

export interface Piece {
  letter: Letter;
  /** Stitches, row by row from the top; within a row from left to right. */
  count: number;
  /** Middle of the head. */
  x: Float32Array;
  y: Float32Array;
  /** Middle of the foot: the head of the stitch it hangs in. */
  fx: Float32Array;
  fy: Float32Array;
  wide: Float32Array;
  /** How the stuffed surface leans there. */
  nx: Float32Array;
  ny: Float32Array;
  /** 0 at the outline, 1 on the crown of the stroke. */
  crown: Float32Array;
  row: Uint16Array;
  /** Neighbours, or -1: left, right, above, below. */
  links: Int16Array;
  /** Its border, when it has one: 1 above, 2 below, 3 both. */
  border: Uint8Array;
  rows: number;
  /** First stitch of every row, and the end. */
  starts: Uint16Array;
  /** The outline in open loops: where, which way out, the stitch they belong to. */
  rim: { x: number; y: number; nx: number; ny: number; of: number }[];
}

interface Raw {
  x: number;
  wide: number;
  span: number;
}

/** Stitches of one span. The ones at a round edge are seen from the side, so they look narrower. */
export function fill(from: number, to: number, n: number): Raw[] {
  const w = to - from;
  const curve = Math.min(w / 2, ROUND);
  // The surface seen from the front: a quarter round at each edge and flat between.
  const lean = 1.02;
  const arc = (curve * lean) / Math.sin(lean);
  const flat = w - 2 * curve;
  const all = flat + 2 * arc;
  const seen = (s: number): number => {
    if (s < arc) return from + curve - Math.sin(((arc - s) / arc) * lean) * (curve / Math.sin(lean));
    if (s > arc + flat) return to - curve + Math.sin(((s - arc - flat) / arc) * lean) * (curve / Math.sin(lean));
    return from + curve + s - arc;
  };
  return Array.from({ length: n }, (_, i) => {
    const [a, b] = [seen((all * i) / n), seen((all * (i + 1)) / n)];
    return { x: (a + b) / 2, wide: b - a, span: 0 };
  });
}

/** How many stitches a span takes: near its natural number, and so that the columns run on from the row below. */
function howMany(from: number, to: number, below: readonly Raw[]): number {
  const w = to - from;
  const real = (w + 2 * Math.min(w / 2, ROUND) * 0.2) / WIDE;
  let [best, least] = [Math.max(1, Math.round(real)), Infinity];
  for (let n = Math.max(1, Math.floor(real) - 1); n <= Math.ceil(real) + 1; n++) {
    const off = Math.abs(Math.log(real / n)) * 3.2;
    let slip = 0;
    const row = fill(from, to, n);
    for (const s of row) {
      let near = 0.5;
      for (const b of below) near = Math.min(near, Math.abs(b.x - s.x) / WIDE);
      slip += near;
    }
    const bad = off + (below.length ? (slip / row.length) * 1.5 : 0);
    if (bad < least) [best, least] = [n, bad];
  }
  return best;
}

export function pieceOf(letter: Letter): Piece {
  const tall = letter.bottom - letter.top;
  const rows = Math.max(3, Math.round(tall / HIGH));
  const high = tall / rows;
  // Knitted from the foot up.
  const made: Raw[][] = Array.from({ length: rows }, () => []);
  for (let r = rows - 1; r >= 0; r--) {
    const y = letter.top + (r + 0.5) * high;
    const below = made[r + 1] ?? [];
    spansAt(letter, y, WIDE * 0.4).forEach(([a, b], k) => {
      for (const s of fill(a, b, howMany(a, b, below))) made[r].push({ ...s, span: k });
    });
  }
  const count = made.reduce((a, r) => a + r.length, 0);
  const f = () => new Float32Array(count);
  const p: Piece = {
    letter, count, rows,
    x: f(), y: f(), fx: f(), fy: f(), wide: f(), nx: f(), ny: f(), crown: f(),
    row: new Uint16Array(count), links: new Int16Array(count * 4).fill(-1), border: new Uint8Array(count), starts: new Uint16Array(rows + 1), rim: [],
  };
  let i = 0;
  for (let r = 0; r < rows; r++) {
    p.starts[r] = i;
    i += made[r].length;
  }
  p.starts[rows] = count;
  for (let r = 0; r < rows; r++) {
    const mid = letter.top + (r + 0.5) * high;
    made[r].forEach((s, k) => {
      const at = p.starts[r] + k;
      [p.x[at], p.y[at], p.wide[at], p.row[at]] = [s.x, mid - high * 0.5, s.wide, r];
      if (k > 0 && made[r][k - 1].span === s.span) {
        p.links[at * 4] = at - 1;
        p.links[(at - 1) * 4 + 1] = at;
      }
      let [near, far] = [-1, 1.05];
      (made[r + 1] ?? []).forEach((b, j) => {
        const off = Math.abs(b.x - s.x) / WIDE;
        if (off < far) [near, far] = [j, off];
      });
      if (near >= 0) {
        const low = p.starts[r + 1] + near;
        p.links[at * 4 + 3] = low;
        if (p.links[low * 4 + 2] < 0 || Math.abs(p.x[p.links[low * 4 + 2]] - made[r + 1][near].x) > Math.abs(s.x - made[r + 1][near].x)) p.links[low * 4 + 2] = at;
        // Two that share one below stand a little apart in it.
        p.fx[at] = s.x + (made[r + 1][near].x - s.x) * 0.8;
      } else {
        p.fx[at] = s.x;
        p.border[at] |= 2;
      }
      p.fy[at] = mid + high * 0.5;
      const d = Math.max(0, deep(letter, s.x, mid));
      const t = Math.min(1, d / ROUND);
      const [ox, oy] = outward(letter, s.x, mid, 2.4);
      const steep = Math.sqrt(1 - Math.min(0.98, t)) ** 1.25;
      [p.nx[at], p.ny[at], p.crown[at]] = [ox * steep, oy * steep, t];
    });
  }
  for (let at = 0; at < count; at++) if (p.links[at * 4 + 2] < 0) p.border[at] |= 1;
  p.rim = rimOf(letter, 4.1).map((q) => {
    let [of, best] = [0, Infinity];
    for (let k = 0; k < count; k++) {
      const off = (p.x[k] - q.x) ** 2 + ((p.y[k] + p.fy[k]) / 2 - q.y) ** 2;
      if (off < best) [of, best] = [k, off];
    }
    return { ...q, of };
  });
  return p;
}

/** A stitch of the whole title: the piece and its number in it. */
export interface Step {
  piece: number;
  at: number;
  /** When it opens, counted in stitches: the turn at the end of a row takes a moment longer. */
  when: number;
}

/**
 * The way the thread leaves the title: from row `row` of one letter down to its foot, then what is left above it, then
 * the next letter. Within a row there and back. `from` is the stitch the hand has taken.
 */
export function pathOf(pieces: readonly Piece[], order: readonly number[], first?: { row: number; at: number }): Step[] {
  const out: Step[] = [];
  let when = 0;
  let right = false;
  order.forEach((k, n) => {
    const p = pieces[k];
    const begin = n === 0 && first ? first.row : 0;
    const rows = Array.from({ length: p.rows }, (_, r) => (r < p.rows - begin ? r + begin : p.rows - 1 - r));
    rows.forEach((r, j) => {
      const all = Array.from({ length: p.starts[r + 1] - p.starts[r] }, (_, i) => p.starts[r] + i);
      if (!right) all.reverse();
      if (n === 0 && j === 0 && first) {
        const i = all.indexOf(first.at);
        all.unshift(...all.splice(Math.max(0, i)));
      }
      for (const at of all) out.push({ piece: k, at, when: when++ });
      when += 1.4;
      right = !right;
    });
  });
  return out;
}

/** The letters in the order in which they come undone, from `k` to the front and then on behind it. */
export const orderFrom = (k: number, count: number): number[] => [...Array.from({ length: k + 1 }, (_, i) => k - i), ...Array.from({ length: count - k - 1 }, (_, i) => k + 1 + i)];

/** Colours a stitch can be made of: 0..1 runs from the title's lime to its turquoise, the others are wool of their own. */
export const RED = 2;
export const BLUE = 3;
export const SAND = 4;
export const rampOf = (y: number): number => Math.max(0, Math.min(1, y / 97));
/** The pattern the title comes back in: bands of red and blue, with stitches of sand between them. */
export function patternOf(row: number, column: number): number {
  const r = ((row % 9) + 9) % 9;
  const odd = ((column % 2) + 2) % 2 === 1;
  if (r < 2) return RED;
  if (r === 2) return odd ? RED : SAND;
  if (r === 3) return SAND;
  if (r === 4) return odd ? BLUE : SAND;
  if (r < 7) return BLUE;
  if (r === 7) return odd ? SAND : BLUE;
  return odd ? SAND : RED;
}
