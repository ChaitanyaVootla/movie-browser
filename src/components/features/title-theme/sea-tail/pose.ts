/** Sea tail: the line her body follows and the frame it carries along. Pure. Tail units: 1 = a css px at size 1; y goes up, z towards us. */

/** Points along her, from deep under the water to the root of the fluke. */
export const NODES = 25;
/** Her length along the spine, and how much of it lies under the water when she is all the way up. */
export const LONG = 394;
export const UNDER = 96;
/** From the water to the top of the fluke. */
export const TALL = 386;
export const FLUKE = 184;
/** The node where the fluke grows out of her: the last scales sit on it. */
const GROWS = NODES - 3;

export const KEYS = ["a0", "a1", "a2", "b0", "b1", "b2", "turn", "up", "spread", "curl"] as const;
export type Key = (typeof KEYS)[number];
/**
 * a: her line's angle to the right at the root, in the middle and at the fluke; b: the same towards us (radians).
 * turn: round her own line; up: 1 out of the water, 0 just under it; spread: the fluke, 0 folded .. 1; curl: its tips towards us.
 */
export type Pose = Record<Key, number>;

export const REST: Pose = { a0: 0.3, a1: 0.13, a2: -0.44, b0: -0.06, b1: 0.05, b2: 0.12, turn: 0.4, up: 1, spread: 1, curl: 0.3 };

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Half her width at a share of her length: strong hips, a thin root of the tail, and the flat wedge that goes into the fluke. */
export const radiusAt = (s: number) => (13.5 + 35 * Math.pow(1 - smooth(0.12, 0.97, s), 0.98)) * (1 + 0.25 * smooth(0.88, 0.96, s)) * (1 - 0.6 * smooth(0.965, 1, s));

/** Through three values at 0, 1/2 and 1. */
const through = (a: number, b: number, c: number, s: number) => a + s * (-3 * a + 4 * b - c) + s * s * (2 * a - 4 * b + 2 * c);

export interface Line {
  /** x, y, z, half width for every node. */
  at: Float32Array;
  /** The direction to her side (3) and the rows of scales so far. */
  side: Float32Array;
  /** The fluke's frame: where it begins, along, to the side, to us. */
  root: readonly [number, number, number];
  along: readonly [number, number, number];
}

export const newLine = (): Line => ({ at: new Float32Array(NODES * 4), side: new Float32Array(NODES * 4), root: [0, 0, 0], along: [0, 1, 0] });

/** One row of scales every so many half widths. */
const ROW = 0.17;

/** Lays her along the pose. She slips through the water at one point: x = 0, z = 0 is always where she comes out of it. `swim` bends her like a swimming fish. */
export function layLine(p: Pose, swim: number, much: number, out: Line): Line {
  const step = LONG / (NODES - 1);
  let [x, y, z, row] = [0, -UNDER - (1 - p.up) * TALL, 0, 0];
  let cross: [number, number] | null = null;
  let dir: [number, number, number] = [0, 1, 0];
  for (let i = 0; i < NODES; i++) {
    const s = i / (NODES - 1);
    const a = through(p.a0, p.a1, p.a2, s) + much * (0.25 + s) * Math.sin(swim - s * 5.2);
    const b = through(p.b0, p.b1, p.b2, s) + 0.6 * much * (0.2 + s) * Math.sin(swim * 0.9 - s * 4.4 + 1.1);
    dir = [Math.sin(a) * Math.cos(b), Math.cos(a) * Math.cos(b), Math.sin(b)];
    if (i > 0) {
      const [ox, oy, oz] = [x, y, z];
      x += dir[0] * step;
      y += dir[1] * step;
      z += dir[2] * step;
      if (!cross && oy <= 0 && y > 0) {
        const k = -oy / (y - oy);
        cross = [ox + (x - ox) * k, oz + (z - oz) * k];
      }
    }
    const r = radiusAt(s);
    if (i > 0) row += step / (ROW * r);
    // Her side: to the right, square to the line, then turned round it.
    const flat = [Math.cos(a), -Math.sin(a), 0];
    const front = [flat[1] * dir[2] - flat[2] * dir[1], flat[2] * dir[0] - flat[0] * dir[2], flat[0] * dir[1] - flat[1] * dir[0]];
    const t = p.turn * (0.75 + 0.35 * s);
    const [c, q] = [Math.cos(t), Math.sin(t)];
    out.at.set([x, y, z, r], i * 4);
    out.side.set([flat[0] * c + front[0] * q, flat[1] * c + front[1] * q, flat[2] * c + front[2] * q, row], i * 4);
  }
  const [dx, dz] = cross ?? [x, z];
  for (let i = 0; i < NODES; i++) {
    out.at[i * 4] -= dx;
    out.at[i * 4 + 2] -= dz;
  }
  out.root = [out.at[GROWS * 4], out.at[GROWS * 4 + 1], out.at[GROWS * 4 + 2]];
  out.along = dir;
  return out;
}

/** The highest point of the line, for what drips from her and where the fluke strikes. */
export const tipOf = (l: Line): readonly [number, number, number] => [l.root[0] + l.along[0] * FLUKE * 0.6, l.root[1] + l.along[1] * FLUKE * 0.6, l.root[2] + l.along[2] * FLUKE * 0.6];
