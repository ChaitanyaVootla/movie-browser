/**
 * What is worked out once per visit, a few milliseconds at a time: tileable noise, the relief of the bed of coals and
 * the skin of the sticks (cracked char, and bark). Plain bytes for textures; no DOM.
 */
import { clamp, createRng, type Rng } from "../kit";

export const NOISE = 256;
export const COALS = { width: 384, height: 128 };
export const SKIN = { width: 256, height: 40, rows: 6 };

const byte = (v: number) => clamp(Math.round(v * 255), 0, 255);
const smooth = (t: number) => t * t * (3 - 2 * t);
const step = (a: number, b: number, v: number) => smooth(clamp((v - a) / (b - a), 0, 1));

/** One octave of value noise that repeats after `n` cells over the unit square. */
function lattice(rng: Rng, n: number): (x: number, y: number) => number {
  const grid = Float32Array.from({ length: n * n }, () => rng());
  return (x, y) => {
    const [gx, gy] = [x * n, y * n];
    const [ix, iy] = [Math.floor(gx), Math.floor(gy)];
    const [fx, fy] = [smooth(gx - ix), smooth(gy - iy)];
    const [x0, y0] = [((ix % n) + n) % n, ((iy % n) + n) % n];
    const [x1, y1] = [(x0 + 1) % n, (y0 + 1) % n];
    const a = grid[y0 * n + x0] + (grid[y0 * n + x1] - grid[y0 * n + x0]) * fx;
    const b = grid[y1 * n + x0] + (grid[y1 * n + x1] - grid[y1 * n + x0]) * fx;
    return a + (b - a) * fy;
  };
}

export function fbm(rng: Rng, base: number, octaves: number): (x: number, y: number) => number {
  const layers = Array.from({ length: octaves }, (_, i) => lattice(rng, base << i));
  const all = layers.reduce((s, _, i) => s + 0.55 ** i, 0);
  return (x, y) => layers.reduce((s, f, i) => s + f(x, y) * 0.55 ** i, 0) / all;
}

/** Four tileable noises in one picture: broad, broad (another), fine, and grain. Not bytes: their steps would show as terraces in the snow. */
function* noise(rng: Rng): Generator<void, Float32Array, void> {
  const out = new Float32Array(NOISE * NOISE * 4);
  const [a, b, c] = [fbm(rng, 8, 4), fbm(rng, 5, 4), fbm(rng, 32, 3)];
  // Stretched to the whole range: averaged octaves huddle round one half.
  const wide = (v: number) => clamp((v - 0.5) * 1.7 + 0.5, 0, 1);
  for (let y = 0; y < NOISE; y++) {
    for (let x = 0; x < NOISE; x++) {
      const [u, v] = [x / NOISE, y / NOISE];
      out.set([wide(a(u, v)), wide(b(u, v)), wide(c(u, v)), rng()], (y * NOISE + x) * 4);
    }
    if (y % 6 === 5) yield;
  }
  return out;
}

/**
 * The bed from slightly above: some forty broken lumps, the near ones over the far ones.
 * Red and green: the normal; blue: how open it is to the heat inside; alpha: 0 no coal, else how much ash lies on it.
 */
function* coals(rng: Rng): Generator<void, Uint8Array, void> {
  const { width: w, height: h } = COALS;
  const out = new Uint8Array(w * h * 4);
  const depth = new Float32Array(w * h).fill(-1);
  const rough = fbm(rng, 16, 3);
  const crackle = fbm(rng, 24, 2);
  const lumps = Array.from({ length: 64 }, (_, i) => {
    const a = i * 2.39996;
    const d = Math.sqrt((i + 0.5) / 64);
    const r = (i % 5 === 0 ? 23 : 12) + rng() * 9 - d * 4;
    const corners = 5 + Math.floor(rng() * 3);
    const from = rng() * 6.28;
    // Each side is a cut of its own: how far out, which way.
    const cuts = Array.from({ length: corners }, (_, k) => {
      const at = from + ((k + (rng() - 0.5) * 0.7) / corners) * 6.283;
      return [Math.cos(at), Math.sin(at), 0.62 + rng() * 0.38] as const;
    });
    return { x: w / 2 + Math.cos(a) * d * (w / 2 - 22), y: h * 0.56 + Math.sin(a) * d * (h / 2 - 20), r, cuts, seed: rng(), flat: 0.6 + rng() * 0.25, top: 0.42 + rng() * 0.25 };
  }).sort((p, q) => p.y - q.y);
  for (const c of lumps) {
    const reach = Math.ceil(c.r * 1.5);
    for (let y = Math.max(0, Math.floor(c.y - reach)); y < Math.min(h, c.y + reach); y++) {
      for (let x = Math.max(0, Math.floor(c.x - reach)); x < Math.min(w, c.x + reach); x++) {
        const bump = rough(x / w + c.seed * 3, y / h + c.seed);
        const [dx, dy] = [(x - c.x) / (c.r * 1.2), (y - c.y) / (c.r * c.flat)];
        let rho = 0;
        let [sx, sy] = [0, 0];
        for (const [cx, cy, out] of c.cuts) {
          const far = (dx * cx + dy * cy) / out;
          if (far > rho) [rho, sx, sy] = [far, cx, cy];
        }
        rho *= 0.88 + 0.26 * bump;
        if (rho >= 1) continue;
        const z = (1 - Math.max(0, rho - c.top) / (1 - c.top)) * c.r * 0.7 + c.y * 0.9;
        const at = y * w + x;
        if (z < depth[at]) continue;
        depth[at] = z;
        // A flat top, then the broken side.
        const lean = 0.95 * step(c.top - 0.1, c.top + 0.12, rho);
        const nx = clamp(sx * lean + (bump - 0.5) * 1.2, -1, 1);
        const ny = clamp(sy * lean + (rough(x / w + 0.4, y / h + c.seed) - 0.5) * 1.2, -1, 1);
        const crack = 1 - step(0, 0.04, Math.abs(crackle(x / w + c.seed, y / h) - 0.5));
        const ridge = 1 - step(0, 0.1, Math.abs(rho - c.top));
        const open = clamp(step(0.72, 1, rho) * 0.95 + crack * 0.6 * step(0.3, 0.6, c.seed) + ridge * 0.16, 0, 1);
        const ash = clamp(step(0.34, 0.74, bump + 0.4 * (c.seed - 0.4) - ny * 0.3) * (1 - open * 0.8), 0, 1);
        out.set([byte(nx * 0.5 + 0.5), byte(ny * 0.5 + 0.5), byte(0.08 + 0.92 * open), byte(0.35 + 0.65 * ash)], at * 4);
      }
    }
    yield;
  }
  return out;
}

/**
 * The skin of the sticks, one row of the picture each: four of char, cracked across and along into small domed
 * scales, then two of bark. Red and green: how the relief leans along and across; blue: cracks; alpha: tone.
 */
function* skins(rng: Rng): Generator<void, Uint8Array, void> {
  const { width: w, height: h, rows } = SKIN;
  const out = new Uint8Array(w * h * rows * 4);
  for (let row = 0; row < rows; row++) {
    const char = row < 4;
    const grain = fbm(rng, 6, 4);
    const fibre = fbm(rng, 4, 3);
    // Bands along the stick; in each, cracks across at their own places.
    const bands = char ? [0, 0.2 + rng() * 0.08, 0.45 + rng() * 0.1, 0.72 + rng() * 0.08, 1] : [0, 1];
    const cuts = bands.slice(1).map(() => {
      const at = [-0.02];
      while (at[at.length - 1] < 1) at.push(at[at.length - 1] + 0.032 + rng() * 0.045);
      return at;
    });
    const height = new Float32Array(w * h);
    const cracks = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = x / w + (grain(x / w, y / h) - 0.5) * 0.022;
        const v = y / h + (grain(x / w + 0.5, y / h) - 0.5) * 0.12;
        const at = y * w + x;
        if (!char) {
          const line = fibre(x / w / 2, y / h);
          height[at] = line * 1.6 + grain(x / w, y / h) * 0.8;
          cracks[at] = 0.8 * (1 - step(0, 0.05, Math.abs(fibre(x / w / 2 + 0.3, y / h) - 0.5)));
          continue;
        }
        const band = clamp(bands.findIndex((b) => v < b) - 1, 0, bands.length - 2);
        const list = cuts[band];
        let i = 1;
        while (i < list.length - 1 && list[i] < u) i++;
        const across = Math.min(u - list[i - 1], list[i] - u) * w;
        const along = Math.min(Math.abs(v - bands[band]), Math.abs(bands[band + 1] - v)) * h;
        const edge = Math.min(across, along * 1.15);
        cracks[at] = 1 - step(0.25, 1.9, edge);
        height[at] = Math.min(1, edge / 4.5) ** 0.6 * 2.4 + grain(x / w * 2, y / h) * 1.1;
      }
      if (y % 8 === 7) yield;
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const at = y * w + x;
        const du = height[y * w + ((x + 1) % w)] - height[y * w + ((x + w - 1) % w)];
        const dv = height[Math.min(h - 1, y + 1) * w + x] - height[Math.max(0, y - 1) * w + x];
        out.set([byte(0.5 - du * 0.28), byte(0.5 - dv * 0.28), byte(cracks[at]), byte(grain(x / w + 0.2, y / h))], (row * h + y) * w * 4 + x * 4);
      }
    }
    yield;
  }
  return out;
}

export interface Relief {
  noise: Float32Array;
  coals: Uint8Array;
  skins: Uint8Array;
}

export function* relief(seed: number): Generator<void, Relief, void> {
  const rng = createRng(seed);
  return { noise: yield* noise(rng), coals: yield* coals(rng), skins: yield* skins(rng) };
}
