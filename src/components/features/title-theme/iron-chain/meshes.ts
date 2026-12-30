/** The iron, as swept bars: a link, the open-bow shackle with its pin, the stake with its eye. Unit = one link's outer length. Pure. */
import { createRng, smoothstep } from "../kit";

/** Bar thickness and outer width of a link; the next link sits `PITCH` further on. */
export const BAR = 0.215;
export const WIDE = 0.68;
export const PITCH = 1 - 2 * BAR;
/** The shackle: from the pin's middle to the inside of the bow, half its width, bar radius. */
export const BOW = { length: 0.98, half: 0.47, bar: 0.098 };
/** The stake: foot to the middle of its eye, radius of the eye. */
export const STAKE = { eye: 1.62, ring: 0.3, bar: 0.125, sunk: 0.5 };

/** Per vertex: position 3, normal 3, place along the bar, wear, open sky (ambient). */
export const VERTEX_FLOATS = 9;
export interface Mesh {
  vertices: Float32Array;
  indices: Uint16Array;
}
type V3 = readonly [number, number, number];

interface Sweep {
  points: V3[];
  /** The direction across the bar that stays fixed (the plane's normal of a flat curve). */
  side: V3;
  closed: boolean;
  /** Radii along `side` and in the curve's plane at point i, and what wears there. */
  at: (i: number, angle: number) => { r: number; flat?: number; wear?: number; sky?: number; s?: number };
  around: number;
}

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** A bar along a flat curve. Normals come from the surface itself, so dents and flats are lit right. */
function sweep({ points, side, closed, at, around }: Sweep): Mesh {
  const n = points.length;
  const rings = n;
  const grid: V3[] = [];
  const info: number[] = [];
  for (let i = 0; i < rings; i++) {
    const a = points[closed ? (i + n - 1) % n : Math.max(0, i - 1)];
    const b = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const t = unit(sub(b, a));
    const out = cross(side, t);
    for (let j = 0; j < around; j++) {
      const angle = (j / around) * Math.PI * 2;
      const p = at(i, angle);
      const [c, s] = [Math.cos(angle) * p.r, Math.sin(angle) * p.r * (p.flat ?? 1)];
      grid.push([points[i][0] + out[0] * c + side[0] * s, points[i][1] + out[1] * c + side[1] * s, points[i][2] + out[2] * c + side[2] * s]);
      info.push(p.s ?? i / n, p.wear ?? 0, p.sky ?? 1);
    }
  }
  const id = (i: number, j: number) => ((i + rings) % rings) * around + ((j + around) % around);
  const v: number[] = [];
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < around; j++) {
      const k = id(i, j);
      const along = sub(grid[closed || i < rings - 1 ? id(i + 1, j) : k], grid[closed || i > 0 ? id(i - 1, j) : k]);
      const round = sub(grid[id(i, j + 1)], grid[id(i, j - 1)]);
      const centre = points[i];
      let normal = unit(cross(round, along));
      const outwards = sub(grid[k], centre);
      if (normal[0] * outwards[0] + normal[1] * outwards[1] + normal[2] * outwards[2] < 0) normal = [-normal[0], -normal[1], -normal[2]];
      v.push(...grid[k], ...normal, info[k * 3], info[k * 3 + 1], info[k * 3 + 2]);
    }
  const f: number[] = [];
  for (let i = 0; i < (closed ? rings : rings - 1); i++)
    for (let j = 0; j < around; j++) f.push(id(i, j), id(i + 1, j), id(i, j + 1), id(i, j + 1), id(i + 1, j), id(i + 1, j + 1));
  if (!closed)
    for (const [i, turn] of [
      [0, -1],
      [rings - 1, 1],
    ]) {
      const t = unit(sub(points[Math.min(n - 1, i + 1)], points[Math.max(0, i - 1)]));
      const base = v.length / VERTEX_FLOATS;
      const p = at(i, 0);
      v.push(...points[i], t[0] * turn, t[1] * turn, t[2] * turn, p.s ?? i / n, p.wear ?? 0, p.sky ?? 1);
      for (let j = 0; j < around; j++) v.push(...grid[id(i, j)], t[0] * turn, t[1] * turn, t[2] * turn, p.s ?? i / n, (p.wear ?? 0) * 0.6, p.sky ?? 1);
      for (let j = 0; j < around; j++) f.push(base, base + 1 + j, base + 1 + ((j + 1) % around));
    }
  return { vertices: new Float32Array(v), indices: new Uint16Array(f) };
}

export function join(parts: Mesh[]): Mesh {
  const vertices = new Float32Array(parts.reduce((s, m) => s + m.vertices.length, 0));
  const indices = new Uint16Array(parts.reduce((s, m) => s + m.indices.length, 0));
  let v = 0;
  let f = 0;
  for (const m of parts) {
    vertices.set(m.vertices, v);
    const base = v / VERTEX_FLOATS;
    m.indices.forEach((i, k) => (indices[f + k] = i + base));
    v += m.vertices.length;
    f += m.indices.length;
  }
  return { vertices, indices };
}

/** A slow, seeded unevenness: what a hammer leaves. */
function hammered(seed: number): (t: number, angle: number) => number {
  const rng = createRng(seed);
  const waves = Array.from({ length: 6 }, (_, i) => ({ k: 1 + i, m: i % 3, a: (rng() - 0.5) * 0.09, p: rng() * 7 }));
  return (t, angle) => waves.reduce((s, w) => s + w.a * Math.sin(w.k * t * Math.PI * 2 + w.m * angle + w.p), 1);
}

/** One oval link, lying in the x/y plane, x along the chain. It starts and ends at the weld in the middle of one side, where it can open. */
export function linkMesh(along = 56, around = 14): Mesh {
  const r = BAR / 2;
  const [hx, hy] = [0.5 - r, WIDE / 2 - r];
  const straight = 2 * (hx - hy);
  const total = 2 * straight + 2 * Math.PI * hy;
  const uneven = hammered(11);
  const points: V3[] = [];
  // Open (the two ends lie on each other): the weld must be able to part.
  for (let i = 0; i <= along; i++) {
    let d = (i / along) * total + straight / 2;
    let p: V3;
    if (d >= total) d -= total;
    if (d < straight) p = [-straight / 2 + d, -hy, 0];
    else if (d < straight + Math.PI * hy) {
      const a = (d - straight) / hy - Math.PI / 2;
      p = [straight / 2 + Math.cos(a) * hy, Math.sin(a) * hy, 0];
    } else if (d < 2 * straight + Math.PI * hy) p = [straight / 2 - (d - straight - Math.PI * hy), hy, 0];
    else {
      const a = (d - 2 * straight - Math.PI * hy) / hy + Math.PI / 2;
      p = [-straight / 2 + Math.cos(a) * hy, Math.sin(a) * hy, 0];
    }
    points.push(p);
  }
  return sweep({
    points,
    side: [0, 0, 1],
    closed: false,
    around,
    at: (i, angle) => {
      const s = i / along;
      const [x, y] = points[i];
      const weld = Math.max(0, 1 - Math.min(s, 1 - s) / 0.045);
      const end = smoothstep(straight / 2 + hy * 0.35, hx, Math.abs(x));
      // The bar runs counter-clockwise, so cos(angle) > 0 faces the hole.
      const inner = smoothstep(0.1, 0.95, Math.cos(angle));
      return {
        r: r * uneven(s, angle) * (1 + 0.13 * weld - 0.1 * end * inner),
        s,
        wear: end * inner,
        sky: 1 - 0.55 * inner * (0.35 + 0.65 * end) - 0.2 * end * (1 - inner) * smoothstep(hy * 0.9, 0, Math.abs(y)),
      };
    },
  });
}

/** The shackle, x from the pin (0) to the inside of the bow. Hand-forged: thick in the bow, flattened to eyes at the ends, a bar through both. */
export function shackleMesh(): Mesh {
  const { length, half, bar } = BOW;
  const cx = length + bar - half - bar * 0.4;
  const points: V3[] = [];
  const legs = 9;
  const turns = 22;
  for (let i = 0; i < legs; i++) points.push([(cx * i) / legs, -half * (0.9 + (0.1 * i) / legs), 0]);
  for (let i = 0; i <= turns; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / turns;
    points.push([cx + Math.cos(a) * half * 1.02, Math.sin(a) * half, 0]);
  }
  for (let i = legs - 1; i >= 0; i--) points.push([(cx * i) / legs, half * (0.93 + (0.07 * i) / legs), 0]);
  const uneven = hammered(23);
  const n = points.length;
  const bow = sweep({
    points,
    side: [0, 0, 1],
    closed: false,
    around: 14,
    at: (i, angle) => {
      const s = i / (n - 1);
      const crown = Math.sin(Math.PI * s);
      const inner = smoothstep(0.1, 0.95, Math.cos(angle));
      return { r: bar * uneven(s, angle) * (0.86 + 0.34 * crown), flat: 0.86, wear: inner * smoothstep(0.75, 1, crown), sky: 1 - 0.3 * inner, s: 0.5 };
    },
  });
  // The eyes: short drums standing on the pin.
  const eye = (y: number) =>
    sweep({
      points: [-0.085, -0.075, 0, 0.075, 0.085].map((d): V3 => [0, y + d, 0]),
      side: [0, 0, 1],
      closed: false,
      around: 18,
      at: (i, angle) => ({ r: (i === 0 || i === 4 ? 0.165 : 0.195) * (1 + 0.05 * Math.sin(angle * 2 + y * 9)), wear: 0.15, sky: 0.9, s: 0.5 }),
    });
  const rod: V3[] = Array.from({ length: 12 }, (_, i): V3 => [0, half + 0.3 - ((2 * half + 0.56) * i) / 11, 0]);
  const pin = sweep({
    points: rod,
    side: [0, 0, 1],
    closed: false,
    around: 12,
    // A beaten head on one end, a slot and a splayed tip on the other.
    at: (i, angle) => ({ r: 0.082 * uneven(i / 11, angle) * (i < 2 ? 1.75 : i === 11 ? 1.12 : 1), flat: i > 9 ? 0.55 : 1, wear: i > 3 && i < 8 ? 0.7 : 0.1, sky: 1, s: 0.5 }),
  });
  return join([bow, eye(-half * 0.9), eye(half * 0.93), pin]);
}

/** A picket pin: a square bar driven into the ground, its top turned into an eye. x = up out of the ground (0 = the grass line). */
export function stakeMesh(): Mesh {
  const { eye, ring, bar, sunk } = STAKE;
  const points: V3[] = [];
  const shaft = 12;
  const from = eye - ring;
  for (let i = 0; i < shaft; i++) {
    const t = i / shaft;
    points.push([-sunk + (from + sunk) * t, 0.03 * Math.sin(t * 5), 0]);
  }
  const turns = 26;
  for (let i = 0; i <= turns; i++) {
    const a = Math.PI + (Math.PI * 2 * 0.97 * i) / turns;
    points.push([eye + Math.cos(a) * ring, Math.sin(a) * ring, 0.05 * (i / turns)]);
  }
  const uneven = hammered(37);
  return sweep({
    points,
    side: [0, 0, 1],
    closed: false,
    around: 12,
    at: (i, angle) => {
      const t = i / (points.length - 1);
      const inRing = smoothstep(shaft - 1, shaft + 4, i);
      // Square in the shaft, round in the eye.
      const square = 1 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
      const inner = smoothstep(0.1, 0.95, Math.cos(angle));
      return {
        r: bar * (0.78 + 0.22 * (1 - inRing)) * uneven(t, angle) * (square * 0.86 * (1 - inRing) + inRing),
        wear: 0.8 * inner * inRing * smoothstep(0.62, 0.8, t),
        sky: 1 - 0.3 * inner * inRing,
        s: 0.5,
      };
    },
  });
}
