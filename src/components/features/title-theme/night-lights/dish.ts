/**
 * The lamps' bodies: shallow dishes pressed by hand out of beeswax. Every one is its own shape: a bent rim, a dent of a thumb, runs of wax
 * down the outside, a pool that has eaten into the wall. Each shape is one pair of rows in a float texture (place + thickness, normal + kind).
 * Radius 1, water at y = 0. Pure.
 */
import { createRng, between, type Rng } from "../kit";

export const AROUND = 160;
/** The way over the edge: outside from below, the lip, the inner wall, the molten pool, its middle. */
const WAY: readonly (readonly [r: number, y: number, lip: number, wet: number])[] = [
  [0.3, -0.24, 0, 0], [0.66, -0.2, 0, 0], [0.84, -0.09, 0, 0], [0.91, 0.0, 0, 0], [0.945, 0.07, 0.12, 0], [0.965, 0.14, 0.3, 0], [0.98, 0.21, 0.52, 0], [0.99, 0.28, 0.76, 0],
  [0.985, 0.34, 0.93, 0], [0.965, 0.375, 1, 0], [0.93, 0.385, 1.03, 0], [0.895, 0.37, 1, 0], [0.87, 0.33, 0.84, 0], [0.85, 0.275, 0.4, 0], [0.82, 0.235, 0.1, 0.2],
  [0.76, 0.218, 0, 0.8], [0.62, 0.214, 0, 1], [0.4, 0.214, 0, 1], [0.18, 0.222, 0, 1], [0.0, 0.25, 0, 0.8],
];
export const ALONG = WAY.length;
export const VERTICES = AROUND * ALONG;
export const KINDS = 10;
/** Where the wick stands out of the wax. */
export const WICK_FOOT = 0.23;

interface Run {
  at: number;
  wide: number;
  end: number;
  thick: number;
}
interface Shape {
  waves: { n: number; r: number; y: number; at: number }[];
  dent: { at: number; wide: number; r: number; y: number };
  runs: Run[];
}

function shapeOf(rng: Rng): Shape {
  const waves = [1, 2, 3, 5, 8].map((n) => ({ n, r: n === 1 ? 0 : between(rng, 0.25, 1) * (0.075 / n), y: between(rng, 0.3, 1) * (0.085 / Math.sqrt(n)) * 0.62, at: rng() * Math.PI * 2 }));
  const dent = { at: rng() * Math.PI * 2, wide: between(rng, 0.2, 0.42), r: between(rng, 0.02, 0.1), y: between(rng, 0.03, 0.12) };
  const runs = Array.from({ length: 4 + Math.floor(rng() * 5) }, () => ({ at: rng() * Math.PI * 2, wide: between(rng, 0.085, 0.16), end: between(rng, -0.02, 0.22), thick: between(rng, 0.05, 0.1) }));
  return { waves, dent, runs };
}

const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

function place(s: Shape, a: number, k: number, out: Float32Array, o: number): void {
  const [r0, y0, lip] = WAY[k];
  let r = 1;
  let y = 0;
  for (const w of s.waves) {
    const c = Math.cos(w.n * a + w.at);
    r += c * w.r;
    y += c * w.y;
  }
  const d = turn(a - s.dent.at) / s.dent.wide;
  const dent = Math.exp(-d * d);
  r -= dent * s.dent.r * (0.35 + 0.65 * lip);
  y -= dent * s.dent.y;
  const high = y0 + y * lip;
  let more = 0;
  if (k > 1 && k < 11) {
    for (const run of s.runs) {
      const e = turn(a - run.at) / run.wide;
      const across = Math.exp(-e * e * 1.6);
      if (across < 0.02) continue;
      // It hangs from the lip and ends in a heavy bead.
      const down = high - run.end;
      const bead = Math.exp(-((down / 0.045) ** 2)) * 0.55;
      more += run.thick * across * (Math.min(1, Math.max(0, down / 0.03 + 0.4)) * 0.75 + bead) * (k > 8 ? (11 - k) / 3 : 1);
    }
  }
  const far = r0 * (k < ALONG - 1 ? r : 1) + more;
  out[o] = Math.cos(a) * far;
  out[o + 1] = high;
  out[o + 2] = Math.sin(a) * far;
  // How thick the wax is for the light behind it: thin at the lip and in the dent, thick at the foot and in the runs.
  out[o + 3] = Math.min(1, Math.max(0, 1.05 - high * 1.9 + more * 5 - dent * 0.25));
}

/** Two rows of texels per shape (places, normals), `VERTICES` wide. */
export const dishRoom = () => new Float32Array(VERTICES * 4 * 2 * KINDS);

export function writeDish(seed: number, kind: number, out: Float32Array): void {
  const s = shapeOf(createRng(seed * 131 + kind * 7919));
  const [at, to] = [kind * 2 * VERTICES * 4, (kind * 2 + 1) * VERTICES * 4];
  for (let j = 0; j < AROUND; j++) for (let k = 0; k < ALONG; k++) place(s, (j / AROUND) * Math.PI * 2, k, out, at + (j * ALONG + k) * 4);
  for (let j = 0; j < AROUND; j++) {
    const [l, r] = [((j + AROUND - 1) % AROUND) * ALONG, ((j + 1) % AROUND) * ALONG];
    for (let k = 0; k < ALONG; k++) {
      const [a, b] = [at + (l + k) * 4, at + (r + k) * 4];
      const [c, d] = [at + (j * ALONG + Math.max(0, k - 1)) * 4, at + (j * ALONG + Math.min(ALONG - 1, k + 1)) * 4];
      const [ux, uy, uz] = [out[b] - out[a], out[b + 1] - out[a + 1], out[b + 2] - out[a + 2]];
      const [vx, vy, vz] = [out[d] - out[c], out[d + 1] - out[c + 1], out[d + 2] - out[c + 2]];
      const n = to + (j * ALONG + k) * 4;
      let [x, y, z] = [vy * uz - vz * uy, vz * ux - vx * uz, vx * uy - vy * ux];
      const size = Math.hypot(x, y, z);
      if (k === ALONG - 1 || size < 1e-9) [x, y, z] = [0, 1, 0];
      else [x, y, z] = [x / size, y / size, z / size];
      out[n] = x;
      out[n + 1] = y;
      out[n + 2] = z;
      out[n + 3] = WAY[k][3];
    }
  }
}

/** Triangles over the grid; `skip` > 1 leaves columns out, for lamps far away. */
export function dishTriangles(skip: number): Uint16Array {
  const out: number[] = [];
  for (let j = 0; j < AROUND; j += skip)
    for (let k = 0; k < ALONG - 1; k++) {
      const [a, b] = [j * ALONG + k, ((j + skip) % AROUND) * ALONG + k];
      out.push(a, b, a + 1, b, b + 1, a + 1);
    }
  return new Uint16Array(out);
}
