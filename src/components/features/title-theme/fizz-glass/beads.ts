/** The list of bubbles and drops: a ring that is written once per bead and read by the graphics card. */
import type { Rng } from "../kit";
import { BEAD, KIND } from "./beads.glsl";
import { FLOOR, LEVEL, inner } from "./shape";
import type { Vec } from "./tablets";

const STUCK = 84;

export interface Beads {
  data: Float32Array;
  room: number;
  next: number;
  /** What was written since the last look: first and number, in beads (it may run past the end). */
  fresh: { from: number; count: number };
  /** When the last of them is gone. */
  until: number;
}

export function createBeads(room: number, random: Rng): Beads {
  const data = new Float32Array(room * BEAD);
  for (let i = 0; i < room; i++) data.set([0, 0, 0, 1e9, 0, 0, 0, 0, 0, 0], i * BEAD);
  // The first of them always hang on the wall and on the bottom.
  for (let i = 0; i < STUCK; i++) {
    const low = random() < 0.3;
    const y = low ? FLOOR + 0.03 : FLOOR + 0.1 + (LEVEL - FLOOR - 0.2) * random() ** 1.3;
    const a = random() * Math.PI * 2;
    const r = low ? inner(FLOOR) * Math.sqrt(random()) : inner(y);
    data.set([Math.cos(a) * r, y, Math.sin(a) * r, 0, 0.009 + 0.02 * random() ** 2.4, 0, 0, 0, KIND.clinging, random()], i * BEAD);
  }
  return { data, room, next: STUCK, fresh: { from: 0, count: room }, until: 0 };
}

function put(b: Beads, bead: readonly number[]): void {
  b.data.set(bead, b.next * BEAD);
  if (b.fresh.count === 0) b.fresh.from = b.next;
  b.fresh.count = Math.min(b.room, b.fresh.count + 1);
  b.next = b.next + 1 >= b.room ? STUCK : b.next + 1;
  if (b.next === STUCK) b.fresh = { from: 0, count: b.room };
}

/** A bubble leaves here. Large ones are rare and fast. */
export function bubble(b: Beads, now: number, at: Vec, wide: number, random: Rng, scale = 1): void {
  const size = (0.0055 + 0.034 * random() ** 5) * scale;
  const a = random() * Math.PI * 2;
  const go = random() * wide;
  put(b, [at[0], at[1], at[2], now, size, 0.72 + 13 * size + 0.45 * random(), Math.cos(a) * go, Math.sin(a) * go, KIND.bubble, random()]);
  b.until = Math.max(b.until, now + 4.2);
}

/** A drop flies from here; at home the counter's zero is under the glass. */
export function drop(b: Beads, now: number, at: Vec, v: Vec, size: number, random: Rng): void {
  put(b, [at[0], Math.max(0.01, at[1]), at[2], now, size, v[0], v[1], v[2], KIND.drop, random()]);
  b.until = Math.max(b.until, now + 2.4);
}
