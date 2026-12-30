/**
 * The broken hammer: seven chunks of the head and two of the handle. Hammer space:
 * the head's long axis is x, the handle runs down -y, one unit is about half the
 * whole. The chunks are Voronoi cells of `SEEDS` (the shader cuts the same cells),
 * so they fit together exactly when the offsets reach zero.
 */
export type Vec3 = readonly [number, number, number];

/** Middle of the head; seeds and cell planes are measured from here. */
export const HEAD_Y = 0.42;
/** Cell seeds inside the head, from its middle. Seed 0 belongs to the stub that keeps the collar. */
export const SEEDS: readonly Vec3[] = [
  [0.03, -0.31, 0.02],
  [-0.46, 0.17, 0.15],
  [-0.41, -0.2, -0.05],
  [-0.05, 0.22, 0.24],
  [0.31, 0.21, -0.14],
  [0.47, -0.16, 0.17],
  [-0.06, 0.12, -0.3],
];
export const HEAD_PIECES = SEEDS.length;
/** The lower handle with the pommel. */
export const GRIP = HEAD_PIECES;

export interface Piece {
  id: number;
  /** The point it turns about, hammer space. */
  c: Vec3;
  /** Radius of a ball round `c` that holds it. */
  r: number;
  /** Where it hangs when the hammer is broken: offset from its place, and its turn (yaw, pitch, roll). */
  off: Vec3;
  turn: Vec3;
}

const head = (i: number): Vec3 => [SEEDS[i][0], SEEDS[i][1] + HEAD_Y, SEEDS[i][2]];

/** Hand-placed: the head still reads as one block seen through its own cracks, the grip has dropped away from it. */
export const BODY: readonly Piece[] = [
  { id: 0, c: [0.03, 0.02, 0.02], r: 0.62, off: [0.04, -0.13, 0.02], turn: [0.1, 0.05, 0.12] },
  { id: 1, c: head(1), r: 0.5, off: [-0.22, 0.13, 0.12], turn: [-0.32, -0.18, 0.2] },
  { id: 2, c: head(2), r: 0.56, off: [-0.24, -0.1, -0.04], turn: [0.24, 0.2, 0.16] },
  { id: 3, c: head(3), r: 0.5, off: [-0.03, 0.2, 0.2], turn: [0.16, -0.24, -0.1] },
  { id: 4, c: head(4), r: 0.6, off: [0.17, 0.19, -0.1], turn: [-0.2, 0.12, -0.22] },
  { id: 5, c: head(5), r: 0.55, off: [0.25, -0.09, 0.1], turn: [0.3, 0.14, -0.2] },
  { id: 6, c: head(6), r: 0.55, off: [0.0, 0.08, -0.24], turn: [0.1, 0.3, 0.1] },
  { id: GRIP, c: [0, -0.8, 0], r: 0.62, off: [-0.07, -0.17, 0.05], turn: [0.3, 0.06, -0.17] },
];

/** Loose splinters, placed in the gaps and just outside. */
export const SPLINTERS: readonly Piece[] = [
  { id: 20, c: [-0.2, 0.62, 0.42], r: 0.1, off: [-0.02, 0.3, 0.1], turn: [1.1, 0.4, 0.3] },
  { id: 21, c: [0.2, 0.32, 0.42], r: 0.11, off: [0.05, -0.02, 0.32], turn: [0.2, 1.4, 0.8] },
  { id: 22, c: [-0.6, 0.42, 0.3], r: 0.08, off: [-0.34, 0.02, 0.1], turn: [2.1, 0.3, 1.2] },
  { id: 23, c: [0.6, 0.62, 0.1], r: 0.09, off: [0.33, 0.12, 0.05], turn: [0.7, 2.2, 0.1] },
  { id: 24, c: [0.05, -0.38, 0.08], r: 0.075, off: [0.17, -0.1, 0.1], turn: [1.7, 0.9, 2.0] },
  { id: 25, c: [-0.3, 0.02, 0.3], r: 0.07, off: [-0.12, -0.2, 0.16], turn: [0.4, 2.6, 0.7] },
  { id: 26, c: [0.42, 0.05, 0.3], r: 0.06, off: [0.2, -0.24, 0.12], turn: [2.4, 1.0, 1.5] },
];

/** Neighbours an arc may jump between (body ids). */
export const PAIRS: readonly (readonly [number, number])[] = [
  [1, 2], [1, 3], [3, 4], [4, 5], [2, 0], [0, 5], [3, 0], [0, GRIP], [2, 3], [3, 5],
];
