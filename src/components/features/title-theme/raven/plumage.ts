/**
 * The small feathers of trunk, neck and head, laid once like roof tiles over the
 * rings of `rig.ts` (the shader puts them on the moving body). Pure.
 */
import { createRng } from "../kit/rng";

/** ring position, angle round the body (0 = back, pi = belly), length, half width, splay, lift, seed, softness (0 = tile with an edge, 1 = down). */
export const TUFT_FLOATS = 8;

interface Row {
  length: number;
  half: number;
  step: number;
  /** Girth here, for the count. */
  girth: number;
  soft: number;
}

function rowAt(s: number): Row {
  if (s < 5.4) {
    const girth = 0.35 + 0.72 * Math.sin(Math.min(1, s / 4.4) * 1.45);
    return { length: 0.14, half: 0.031, step: 0.34, girth, soft: 0.1 };
  }
  if (s < 8.9) return { length: 0.115, half: 0.0205, step: 0.33, girth: 0.88 - 0.075 * (s - 5.4), soft: 0.45 };
  return { length: 0.062, half: 0.0155, step: 0.33, girth: 0.55 - 0.075 * (s - 9), soft: 0.85 };
}

export function layPlumage(seed = 1399): Float32Array {
  const rng = createRng(seed);
  const out: number[] = [];
  let odd = 0;
  for (let s = 0.25; s < 12.1; ) {
    const r = rowAt(s);
    const n = Math.max(7, Math.round(r.girth / (r.half * 2 * 0.74)));
    for (let i = 0; i < n; i++) {
      const turn = ((i + odd * 0.5 + (rng() - 0.5) * 0.35) / n) * Math.PI * 2;
      const belly = 0.5 - 0.5 * Math.cos(turn);
      // Long pointed throat feathers, looser ones on the belly.
      const throat = s > 5.6 && s < 9.2 ? belly * belly : 0;
      // Nothing grows over the eye.
      const eye = Math.hypot((s - 10.95) / 0.46, (Math.abs(turn > Math.PI ? turn - 2 * Math.PI : turn) - 1.27) / 0.3);
      if (eye < 1) continue;
      out.push(
        s + (rng() - 0.5) * 0.16,
        turn,
        r.length * (0.88 + rng() * 0.24) * (1 + 0.45 * throat),
        r.half * (0.9 + rng() * 0.25) * (1 - 0.15 * throat),
        (rng() - 0.5) * 0.32,
        rng(),
        rng(),
        Math.min(1, r.soft + 0.3 * throat + (s < 3 ? 0.35 * belly : 0))
      );
    }
    odd = 1 - odd;
    s += r.step;
  }
  return new Float32Array(out);
}

/** Grid of one feather: across (-1, 0, 1) by along (0..1), as triangles. `rows` are the shares along its length. */
export function featherGrid(rows: readonly number[]): { points: Float32Array; index: Uint16Array } {
  const points: number[] = [];
  const index: number[] = [];
  rows.forEach((v, j) => {
    points.push(-1, v, 0, v, 1, v);
    if (!j) return;
    const b = j * 3;
    for (const k of [0, 1]) index.push(b - 3 + k, b - 2 + k, b + k, b + k, b - 2 + k, b + 1 + k);
  });
  return { points: new Float32Array(points), index: new Uint16Array(index) };
}

/** A closed grid round the body, for the dark skin under the feathers. */
export function skinGrid(along: number, round: number): { points: Float32Array; index: Uint16Array } {
  const points: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= along; j++) for (let i = 0; i <= round; i++) points.push((i / round) * Math.PI * 2, (j / along) * 12);
  for (let j = 0; j < along; j++) {
    for (let i = 0; i < round; i++) {
      const a = j * (round + 1) + i;
      index.push(a, a + 1, a + round + 1, a + round + 1, a + 1, a + round + 2);
    }
  }
  return { points: new Float32Array(points), index: new Uint16Array(index) };
}
