/**
 * BIG HERO 6 as inflated tubes (pure): every letter is a few centre lines of one thickness. Units: the whole title is
 * 1 high, y down from its top; x to the right.
 */
export type P = readonly [x: number, y: number];
export interface Letter {
  /** Half the thickness. */
  r: number;
  points: readonly P[];
  /** Which points a tube runs between. */
  tubes: readonly (readonly [number, number])[];
}

/** Points of a letter in its own box, 0..1 between its outermost centre lines; y down. */
type Shape = { points: readonly P[]; tubes: readonly (readonly [number, number])[] };
const chain = (points: readonly P[], more: readonly (readonly [number, number])[] = []): Shape => ({
  points,
  tubes: [...points.slice(1).map((_, i) => [i, i + 1] as const), ...more],
});

const B = chain([[0.3, 0.5], [0.72, 0.5], [0.95, 0.24], [0.66, 0], [0, 0], [0, 0.5], [0, 1], [0.7, 1], [1, 0.75]], [[8, 1]]);
const I = chain([[0.5, 0], [0.5, 0.5], [0.5, 1]]);
const G = chain([[0.97, 0.13], [0.62, 0], [0.2, 0.1], [0, 0.5], [0.2, 0.9], [0.62, 1], [1, 0.88], [1, 0.54], [0.66, 0.54]]);
const H = chain([[0, 0], [0, 0.5], [0, 1], [1, 0], [1, 0.5], [1, 1]]);
const E = chain([[1, 0], [0, 0], [0, 0.5], [0, 1], [1, 1], [0.86, 0.5]]);
const R = chain([[0, 1], [0, 0.55], [0, 0], [0.68, 0], [0.98, 0.27], [0.68, 0.55], [1, 1]], [[1, 5]]);
const O = chain([[0.5, 0], [0.12, 0.13], [0, 0.5], [0.12, 0.87], [0.5, 1], [0.88, 0.87], [1, 0.5], [0.88, 0.13]], [[7, 0]]);
const SIX = chain([[0.9, 0.04], [0.5, 0], [0.15, 0.17], [0, 0.55], [0.13, 0.88], [0.5, 1], [0.87, 0.9], [1, 0.68], [0.84, 0.47], [0.5, 0.41], [0.14, 0.5]]);

/** Tubes that would join two strokes that do not touch. */
const without = (s: Shape, ...gone: number[]): Shape => ({ points: s.points, tubes: s.tubes.filter((_, i) => !gone.includes(i)) });
const HH: Shape = { points: H.points, tubes: [...without(H, 2).tubes, [1, 4]] };
const EE: Shape = { points: E.points, tubes: [...without(E, 4).tubes, [2, 5]] };

function put(s: Shape, left: number, top: number, width: number, height: number, r: number): Letter {
  return { r, tubes: s.tubes, points: s.points.map(([x, y]) => [left + r + x * (width - 2 * r), top + r + y * (height - 2 * r)] as const) };
}

const [UP, LOW, GAP] = [0.545, 0.415, 0.04];
/** The title, `wide` times as wide as it is high. */
export const LETTERS: readonly Letter[] = [
  put(B, 0, 0, 0.6, UP, 0.083), put(I, 0.635, 0, 0.19, UP, 0.092), put(G, 0.86, 0, 0.62, UP, 0.083),
  put(HH, 0, UP + GAP, 0.35, LOW, 0.066), put(EE, 0.38, UP + GAP, 0.31, LOW, 0.066), put(R, 0.72, UP + GAP, 0.35, LOW, 0.066), put(O, 1.1, UP + GAP, 0.38, LOW, 0.066),
  put(SIX, 1.525, 0, 0.93, 1, 0.142),
];
export const WIDE = 2.455;

/** A tube as it is drawn: from `a` to `b` in `pieces`, bending towards the tubes before and after it (-1: it begins or ends straight). */
export interface Bend {
  letter: number;
  a: number;
  b: number;
  before: number;
  after: number;
  pieces: number;
}
/** Bends of less than about 70 degrees are round, the others are corners. */
export const BENDS: readonly Bend[] = LETTERS.flatMap((l, letter) =>
  l.tubes.map(([a, b]) => {
    const way = (i: number, j: number) => [l.points[j][0] - l.points[i][0], l.points[j][1] - l.points[i][1]];
    const round = (from: readonly number[], to: readonly number[]) => (from[0] * to[0] + from[1] * to[1]) / (Math.hypot(...from) * Math.hypot(...to)) > 0.34;
    const before = l.tubes.find((t) => t[1] === a && round(way(t[0], a), way(a, b)))?.[0] ?? -1;
    const after = l.tubes.find((t) => t[0] === b && round(way(a, b), way(b, t[1])))?.[1] ?? -1;
    const long = Math.hypot(...way(a, b));
    return { letter, a, b, before, after, pieces: before < 0 && after < 0 ? 1 : long > 0.2 ? 4 : 3 };
  }),
);
export const PIECES = BENDS.reduce((n, b) => n + b.pieces, 0);

/** The pieces of all tubes with their points where they are now: ax, ay, bx, by each, and how far along the letter each begins. */
export function pieces(x: ArrayLike<number>, y: ArrayLike<number>, first: readonly number[]): { lines: number[]; along: number[]; ends: number[] } {
  const [lines, along, ends]: number[][] = [[], [], []];
  let gone = 0;
  let last = 0;
  for (const t of BENDS) {
    if (t.letter !== last) {
      ends.push(along.length);
      last = t.letter;
    }
    const at = (i: number): [number, number] => [x[first[t.letter] + i], y[first[t.letter] + i]];
    const [p, q] = [at(t.a), at(t.b)];
    const [m, n] = [t.before < 0 ? p : at(t.before), t.after < 0 ? q : at(t.after)];
    // Hermite: at each end half the way from the point before to the one after.
    const u = t.before < 0 ? [q[0] - p[0], q[1] - p[1]] : [(q[0] - m[0]) / 2, (q[1] - m[1]) / 2];
    const v = t.after < 0 ? [q[0] - p[0], q[1] - p[1]] : [(n[0] - p[0]) / 2, (n[1] - p[1]) / 2];
    let from = p;
    for (let k = 1; k <= t.pieces; k++) {
      const s = k / t.pieces;
      const [a, b, c, d] = [2 * s ** 3 - 3 * s * s + 1, s ** 3 - 2 * s * s + s, 3 * s * s - 2 * s ** 3, s ** 3 - s * s];
      const to: [number, number] = [a * p[0] + b * u[0] + c * q[0] + d * v[0], a * p[1] + b * u[1] + c * q[1] + d * v[1]];
      lines.push(...from, ...to);
      along.push(gone);
      gone += Math.hypot(to[0] - from[0], to[1] - from[1]);
      from = to;
    }
  }
  ends.push(along.length);
  return { lines, along, ends };
}
