/** The bodies of the notebook (pure): boards, page block, and leaves that bend. Everything is written in world places. */
import { CORNER, type Mesh, type Vec3 } from "../kit/mesh/mesh";
import { BOARD, type Seat } from "./seat";

/** Materials, the shader knows them by these numbers. */
export const COVER = 0;
export const LINING = 1;
export const EDGE = 2;
export const PAGE = 3;
export const LEAF = 4;

/** Rounded corners of the boards and of the pages, drawn px. */
const ROUND = 19;
const PAGE_ROUND = 15;
/** The pages end this far inside the boards. */
export const INSIDE = 6;
export const HINGE = 15;

/** How a board or a leaf stands: turned about the spine, trailing behind, and lifted at its free corner. */
export interface Bend {
  open: number;
  /** Its free edge stays behind by this, rad; less than 0 while it opens. */
  lag: number;
  /** The free corner at the foot, rad. */
  lift: number;
  /** 1: something holds the corner at the head down. */
  pin: number;
  /** The foot goes first, seconds of `open`. */
  twist: number;
}

/** The outer end of a row, with a rounded corner at both ends of the spine. */
export function reach(b: number, wide: number, long: number, round: number): number {
  const d = Math.min(b, long - b);
  if (d >= round) return wide;
  return wide - round + Math.sqrt(Math.max(0, round * round - (round - Math.max(0, d)) ** 2));
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The angle over the page at `s` (0 at the spine, 1 at the free edge) and `t` (0 head, 1 foot). */
export function angleAt(bend: Bend, s: number, t: number): number {
  const foot = bend.pin * smooth(0.06, 0.62, t) + (1 - bend.pin) * (0.65 + 0.35 * t);
  return bend.open + bend.twist * (t - 0.35) + bend.lag * s * s + bend.lift * foot * 1.9 * s ** 1.4;
}

/** Places of a grid in the book's own axes: along the head, along the spine, up. */
export type Local = Float32Array;

export interface GridSize {
  across: number;
  rows: readonly number[];
}

/** Rows that are dense where a corner is round. */
export function rowsOf(long: number, round: number, n: number): number[] {
  const inner = Array.from({ length: n + 1 }, (_, i) => round + ((long - 2 * round) * i) / n);
  const ends = [0, 0.1, 0.34, 0.66].map((v) => v * round);
  return [...ends, ...inner, ...ends.map((v) => long - v).reverse()];
}

/** Lays a flat leaf along its bend. `floor`: nothing goes below it. */
export function lay(out: Local, { across, rows }: GridSize, wide: number, long: number, round: number, bend: Bend, from: readonly [number, number], floor: number): void {
  let i = 0;
  for (const b of rows) {
    const end = reach(b, wide, long, round) - from[0];
    let [a, h] = from;
    const step = end / across;
    for (let c = 0; c <= across; c++) {
      if (c) {
        const angle = angleAt(bend, ((c - 0.5) * step) / wide, b / long);
        a += Math.cos(angle) * step;
        h += Math.sin(angle) * step;
      }
      out[i++] = a;
      out[i++] = b;
      out[i++] = Math.max(floor, h);
    }
  }
}

/** Writes a grid as corners, `off` px along its own upper side. */
export function writeGrid(out: Float32Array, first: number, local: Local, { across, rows }: GridSize, seat: Seat, off: number, look: readonly [number, number], flat: { from: number; wide: number; long: number; round: number }): void {
  const w = across + 1;
  const get = (c: number, r: number, i: number) => local[(Math.min(rows.length - 1, Math.max(0, r)) * w + Math.min(across, Math.max(0, c))) * 3 + i];
  let at = first * CORNER;
  const { o, x, y, n, k } = seat;
  for (let r = 0; r < rows.length; r++) {
    const end = reach(rows[r], flat.wide, flat.long, flat.round) - flat.from;
    for (let c = 0; c <= across; c++) {
      const [ax, ay, az] = [0, 1, 2].map((i) => get(c + 1, r, i) - get(c - 1, r, i));
      const [bx, by, bz] = [0, 1, 2].map((i) => get(c, r + 1, i) - get(c, r - 1, i));
      let [na, nb, nh] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
      const l = Math.hypot(na, nb, nh) || 1;
      [na, nb, nh] = [na / l, nb / l, nh / l];
      const [a, b, h] = [get(c, r, 0) + na * off, get(c, r, 1) + nb * off, get(c, r, 2) + nh * off];
      for (let i = 0; i < 3; i++) {
        out[at + i] = o[i] + x[i] * a + y[i] * b + n[i] * h;
        out[at + 3 + i] = x[i] * na + y[i] * nb + n[i] * nh;
      }
      out[at + 6] = look[0];
      out[at + 7] = look[1];
      out[at + 8] = (flat.from + (end * c) / across) / k;
      out[at + 9] = rows[r] / k;
      out[at + 10] = 0;
      at += CORNER;
    }
  }
}

export function gridOrder(order: number[], first: number, across: number, rows: number): void {
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < across; c++) {
    const i = first + r * (across + 1) + c;
    order.push(i, i + 1, i + across + 1, i + 1, i + across + 2, i + across + 1);
  }
}

/** The rim of a board: from its upper edge round to its lower one. Follows the outline of the grid it belongs to. */
const RIM = [[0, 0, 1], [0.42, 0.22, 0.75], [0.55, 0.5, 0], [0.42, 0.78, -0.75], [0, 1, -1]] as const;
const rimPath = (across: number, rows: number): readonly (readonly [number, number])[] => [
  ...Array.from({ length: across + 1 }, (_, c) => [c, 0] as const),
  ...Array.from({ length: rows - 2 }, (_, r) => [across, r + 1] as const),
  ...Array.from({ length: across + 1 }, (_, c) => [across - c, rows - 1] as const),
];
export const rimCorners = (across: number, rows: number) => (2 * (across + 1) + rows - 2) * RIM.length;

export function writeRim(out: Float32Array, first: number, top: number, across: number, rows: number, seat: Seat): void {
  const path = rimPath(across, rows);
  const board = BOARD * seat.k;
  let at = first * CORNER;
  path.forEach(([c, r], i) => {
    const from = (top + r * (across + 1) + c) * CORNER;
    const step = (j: number, m: number) => {
      const [pc, pr] = path[Math.min(path.length - 1, Math.max(0, j))];
      return out[(top + pr * (across + 1) + pc) * CORNER + m];
    };
    const way = [0, 1, 2].map((m) => step(i + 1, m) - step(i - 1, m));
    const up = [out[from + 3], out[from + 4], out[from + 5]];
    const side = [way[1] * up[2] - way[2] * up[1], way[2] * up[0] - way[0] * up[2], way[0] * up[1] - way[1] * up[0]];
    const l = Math.hypot(side[0], side[1], side[2]) || 1;
    for (const [outward, down, lean] of RIM) {
      const e = Math.sqrt(1 - lean * lean);
      for (let m = 0; m < 3; m++) {
        out[at + m] = out[from + m] + (side[m] / l) * outward * board - up[m] * down * board;
        out[at + 3 + m] = (side[m] / l) * e + up[m] * lean;
      }
      out[at + 6] = COVER;
      out[at + 7] = 1;
      // The skin goes on round the edge.
      out[at + 8] = out[from + 8] + (c === across ? down * BOARD : 0);
      out[at + 9] = out[from + 9] + (c === across ? 0 : r ? down * BOARD : -down * BOARD);
      out[at + 10] = 0;
      at += CORNER;
    }
  });
}
export function rimOrder(order: number[], first: number, across: number, rows: number): void {
  const n = RIM.length;
  const long = 2 * (across + 1) + rows - 2;
  for (let i = 0; i < long - 1; i++) for (let j = 0; j < n - 1; j++) {
    const c = first + i * n + j;
    order.push(c, c + 1, c + n, c + 1, c + n + 1, c + n);
  }
}

/** The outline of a leaf of the book from the head of the spine round to its foot: place, outward, way. */
export function outline(wide: number, long: number, round: number, inside: number): { a: number; b: number; na: number; nb: number; way: number }[] {
  const out: { a: number; b: number; na: number; nb: number; way: number }[] = [];
  const [right, foot] = [wide - inside, long - inside];
  let way = 0;
  const put = (a: number, b: number, na: number, nb: number) => {
    const last = out[out.length - 1];
    if (last) way += Math.hypot(a - last.a, b - last.b);
    out.push({ a, b, na, nb, way });
  };
  for (let i = 0; i <= 10; i++) put(inside + ((right - round - inside) * i) / 10, inside, 0, -1);
  for (let i = 1; i <= 6; i++) {
    const t = (i / 6) * Math.PI * 0.5;
    put(right - round + Math.sin(t) * round, inside + round - Math.cos(t) * round, Math.sin(t), -Math.cos(t));
  }
  for (let i = 1; i <= 22; i++) put(right, inside + round + ((foot - 2 * round - inside) * i) / 22, 1, 0);
  for (let i = 1; i <= 6; i++) {
    const t = (i / 6) * Math.PI * 0.5;
    put(right - round + Math.cos(t) * round, foot - round + Math.sin(t) * round, Math.cos(t), Math.sin(t));
  }
  for (let i = 1; i <= 8; i++) put(right - round - ((right - round - inside) * i) / 8, foot, 0, 1);
  return out;
}

/** What never moves: the back board, the spine and the block of pages. */
export function still(mesh: Mesh, seat: Seat): void {
  const { k, wide, long, thick, o, x, y, n } = seat;
  const put = (a: number, b: number, h: number, na: number, nb: number, nh: number, look: number, wear: number, u: number, v: number) => {
    const l = Math.hypot(na, nb, nh) || 1;
    const p = [0, 1, 2].map((i) => o[i] + x[i] * a + y[i] * b + n[i] * h);
    const m = [0, 1, 2].map((i) => (x[i] * na + y[i] * nb + n[i] * nh) / l);
    mesh.points.push(p[0], p[1], p[2], m[0], m[1], m[2], look, wear, u, v, 0);
  };
  const count = () => mesh.points.length / CORNER;
  // The back board: its rim looks out under the pages.
  const board = BOARD * k;
  let first = count();
  const back = outline(wide, long, ROUND * k, 0);
  const slab = [[-24, 1, 0, 1], [0, 1, 0.3, 1], [2.2, 0.75, 1, 0.5], [2.4, 0.4, 1, -0.2], [0.6, 0, 0.6, -1]] as const;
  for (const e of back) for (const [off, h, side, up] of slab) put(e.a + e.na * off * k, e.b + e.nb * off * k, h * board, e.na * side, e.nb * side, up, COVER, off < 0 ? 0 : 1, e.a / k + e.na * (off - h * 4), e.b / k + e.nb * (off - h * 4));
  gridOrder(mesh.order, first, slab.length - 1, back.length);
  // The pages: not one stands exactly over the other.
  first = count();
  const heights = [0.9 * board, thick * 0.22, thick * 0.5, thick * 0.78, thick];
  const edge = outline(wide, long, PAGE_ROUND * k, INSIDE * k);
  edge.forEach((e, i) => heights.forEach((h, j) => {
    const off = (0.9 * Math.sin(i * 1.7 + j * 2.1) + 0.7 * Math.sin(i * 0.61 + j) + (j - 2) * 0.55) * k;
    put(e.a + e.na * off, e.b + e.nb * off, h, e.na, e.nb, 0, EDGE, 0, e.way / k, h / k);
  }));
  gridOrder(mesh.order, first, heights.length - 1, edge.length);
  // The spine, round.
  first = count();
  const round = 11;
  const rows = 14;
  for (let r = 0; r <= rows; r++) for (let i = 0; i <= round; i++) {
    const t = (i / round) * Math.PI;
    const half = (thick + board) / 2;
    put(HINGE * k - Math.sin(t) * 24 * k, (long * r) / rows, half + Math.cos(t) * half, -Math.sin(t) * 1.4, 0, Math.cos(t), COVER, 0, (HINGE - i * 6), (long * r) / rows / k);
  }
  gridOrder(mesh.order, first, round, rows + 1);
}

const ACROSS = 24;
const LEAF_ACROSS = 13;
export const LEAVES = 8;

/** Everything made of leaves: the upper board, the page on top, and the loose leaves. Written again whenever it moves. */
export class Leaves {
  readonly board: GridSize;
  readonly leaf: GridSize;
  readonly corners: number;
  private local: Local;
  private thin: Local;
  constructor(private seat: Seat) {
    const { k, long } = seat;
    this.board = { across: ACROSS, rows: rowsOf(long, ROUND * k, 13) };
    this.leaf = { across: LEAF_ACROSS, rows: rowsOf(long - 2 * INSIDE * k, PAGE_ROUND * k, 7) };
    const [big, small] = [(ACROSS + 1) * this.board.rows.length, (LEAF_ACROSS + 1) * this.leaf.rows.length];
    this.local = new Float32Array(big * 3);
    this.thin = new Float32Array(small * 3);
    this.corners = 2 * big + rimCorners(ACROSS, this.board.rows.length) + (LEAVES + 1) * small;
  }
  order(order: number[], first: number): void {
    const { board, leaf } = this;
    const big = (ACROSS + 1) * board.rows.length;
    gridOrder(order, first, ACROSS, board.rows.length);
    gridOrder(order, first + big, ACROSS, board.rows.length);
    rimOrder(order, first + 2 * big, ACROSS, board.rows.length);
    let at = first + 2 * big + rimCorners(ACROSS, board.rows.length);
    for (let i = 0; i <= LEAVES; i++, at += (LEAF_ACROSS + 1) * leaf.rows.length) gridOrder(order, at, LEAF_ACROSS, leaf.rows.length);
  }
  /** `leaves[i]` null: that leaf lies in the block and is not drawn. */
  write(out: Float32Array, first: number, cover: Bend, leaves: readonly (Bend | null)[]): void {
    const { seat, board, leaf, local, thin } = this;
    const { k, wide, long, thick } = seat;
    const flat = { from: HINGE * k, wide, long, round: ROUND * k };
    lay(local, board, wide, long, ROUND * k, cover, [HINGE * k, thick + BOARD * k * 0.9], -1e6);
    this.keepOff(cover);
    const big = (ACROSS + 1) * board.rows.length;
    writeGrid(out, first, local, board, seat, 0, [COVER, 0], flat);
    writeGrid(out, first + big, local, board, seat, -BOARD * k, [LINING, 0], flat);
    writeRim(out, first + 2 * big, first, ACROSS, board.rows.length, seat);
    const small = (LEAF_ACROSS + 1) * leaf.rows.length;
    let at = first + 2 * big + rimCorners(ACROSS, board.rows.length);
    const [w, l] = [wide - INSIDE * k, long - 2 * INSIDE * k];
    const paper = { from: 8 * k, wide: w, long: l, round: PAGE_ROUND * k };
    const page: Seat = { ...seat, o: [0, 1, 2].map((i) => seat.o[i] + seat.y[i] * INSIDE * k) as unknown as Vec3 };
    for (let i = 0; i <= LEAVES; i++, at += small) {
      const bend = i ? leaves[i - 1] : FLAT;
      if (!bend) {
        out.fill(0, at * CORNER, (at + small) * CORNER);
        continue;
      }
      const up = thick + (i ? 0.5 + i * 0.16 : 0) * k;
      lay(thin, leaf, w, l, PAGE_ROUND * k, bend, [8 * k, up - (i ? 0 : 5 * k)], i ? up : -1e6);
      if (!i) for (let j = 0; j < thin.length; j += 3) thin[j + 2] = thick - 7 * k * Math.exp(-(thin[j] - 8 * k) / (16 * k));
      writeGrid(out, at, thin, leaf, page, 0, i ? [LEAF, i] : [PAGE, 0], paper);
    }
  }
  /** The board lies on the pages, never in them. */
  private keepOff(cover: Bend): void {
    const least = this.seat.thick + BOARD * this.seat.k;
    if (cover.open > 1.2) return;
    for (let j = 2; j < this.local.length; j += 3) this.local[j] = Math.max(least, this.local[j]);
  }
}
export const FLAT: Bend = { open: 0, lag: 0, lift: 0, pin: 0, twist: 0 };
