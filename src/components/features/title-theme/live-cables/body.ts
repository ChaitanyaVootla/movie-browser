/**
 * The broken end of a power cable, built once: a thick rubber sheath split and peeled open, the
 * steel braid under it, three twisted cores in their insulation, and the copper strands that fan
 * out of them, some melted into beads. Lengths are in cable thicknesses. A point is (s, a, b):
 * `s` along the cable (0 = where the bending ends, sheath above, strands below), a and b across it.
 */
import { between, clamp, createRng, lerp, smoothstep, type Rng } from "../kit";

export type V3 = readonly [number, number, number];
export const MAT = { rubber: 0, torn: 1, braid: 2, steel: 3, core: 4, copper: 5, bead: 6 } as const;
/** Bytes per corner: position 3f, normal + material 4b, texture place 2f, shade / give / seed / heat 4b. */
export const STRIDE = 28;
/** How far up the sheath is built. */
export const REACH = 20;

export interface Body {
  corners: Uint8Array;
  index: Uint16Array;
  /** Ends of the bare strands (s, a, b, give): where arcs leave. */
  tips: Float32Array;
}

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

interface Paint {
  mat: number;
  seed?: number;
  /** Shade, give and heat at `t` (0 = root, 1 = end), `u` round it. */
  ao?: (t: number, u: number) => number;
  give?: (t: number) => number;
  heat?: (t: number) => number;
  uv?: (t: number, u: number, p: V3) => readonly [number, number];
}

class Builder {
  private room = 24000;
  private bytes = new ArrayBuffer(this.room * STRIDE);
  private f = new Float32Array(this.bytes);
  private b = new Int8Array(this.bytes);
  private u = new Uint8Array(this.bytes);
  n = 0;
  index: number[] = [];

  corner(p: V3, n: V3, mat: number, uv: readonly [number, number], ao: number, give: number, seed: number, heat: number): number {
    if (this.n >= this.room) return this.n - 1;
    const at = this.n * STRIDE;
    this.f.set([p[0], p[1], p[2]], at / 4);
    this.b.set([n[0] * 127, n[1] * 127, n[2] * 127], at + 12);
    this.u[at + 15] = mat;
    this.f.set(uv, at / 4 + 4);
    this.u.set([clamp(ao, 0, 1) * 255, clamp(give, 0, 1) * 255, clamp(seed, 0, 1) * 255, clamp(heat, 0, 1) * 255], at + 24);
    return this.n++;
  }

  /** A sheet of rows x cols points; its normals are worked out from the neighbours. */
  sheet(rows: number, cols: number, at: (t: number, u: number) => V3, paint: Paint, round: boolean, inside = false): V3[][] {
    const p: V3[][] = [];
    for (let i = 0; i < rows; i++) p.push(Array.from({ length: cols }, (_, j) => at(i / (rows - 1), j / (cols - 1))));
    const first = this.n;
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const [t, u] = [i / (rows - 1), j / (cols - 1)];
        const jl = j > 0 ? j - 1 : round ? cols - 2 : 0;
        const jr = j < cols - 1 ? j + 1 : round ? 1 : cols - 1;
        const du = add(p[i][jr], p[i][jl], -1);
        const dt = add(p[Math.min(rows - 1, i + 1)][j], p[Math.max(0, i - 1)][j], -1);
        const n = unit(inside ? cross(dt, du) : cross(du, dt));
        this.corner(p[i][j], n, paint.mat, paint.uv?.(t, u, p[i][j]) ?? [u, p[i][j][0]], paint.ao?.(t, u) ?? 1, paint.give?.(t) ?? 0, paint.seed ?? 0.5, paint.heat?.(t) ?? 0);
      }
    }
    for (let i = 0; i < rows - 1; i++)
      for (let j = 0; j < cols - 1; j++) {
        const a = first + i * cols + j;
        this.index.push(a, a + 1, a + cols, a + 1, a + cols + 1, a + cols);
      }
    return p;
  }

  /** A round rod along a path, closed with a small dome. */
  rod(path: readonly V3[], radius: (t: number) => number, sides: number, paint: Paint): void {
    let side: V3 = unit(cross(unit(add(path[1], path[0], -1)), [0.31, 0.77, 0.55]));
    const last = path.length - 1;
    const first = this.n;
    for (let i = 0; i <= last; i++) {
      const way = unit(add(path[Math.min(last, i + 1)], path[Math.max(0, i - 1)], -1));
      side = unit(add(side, way, -(side[0] * way[0] + side[1] * way[1] + side[2] * way[2])));
      const up = cross(way, side);
      const t = i / last;
      const r = radius(t);
      for (let k = 0; k <= sides; k++) {
        const w = (k / sides) * Math.PI * 2;
        const n: V3 = add([side[0] * Math.cos(w), side[1] * Math.cos(w), side[2] * Math.cos(w)], up, Math.sin(w));
        this.corner(add(path[i], n, r), n, paint.mat, paint.uv?.(t, k / sides, path[i]) ?? [k / sides, path[i][0]], paint.ao?.(t, k / sides) ?? 1, paint.give?.(t) ?? 0, paint.seed ?? 0.5, paint.heat?.(t) ?? 0);
      }
      if (i === last) {
        const cap = this.corner(add(path[i], way, r * 0.7), way, paint.mat, [0, path[i][0]], paint.ao?.(1, 0) ?? 1, paint.give?.(1) ?? 0, paint.seed ?? 0.5, paint.heat?.(1) ?? 0);
        for (let k = 0; k < sides; k++) this.index.push(first + i * (sides + 1) + k, first + i * (sides + 1) + k + 1, cap);
      }
    }
    for (let i = 0; i < last; i++)
      for (let k = 0; k < sides; k++) {
        const a = first + i * (sides + 1) + k;
        this.index.push(a, a + 1, a + sides + 1, a + 1, a + sides + 2, a + sides + 1);
      }
  }

  /** A lump of metal that ran together. */
  bead(c: V3, r: number, rng: Rng, give: number, seed: number): void {
    const [k1, k2] = [between(rng, 0, 6), between(rng, 0, 6)];
    const long = between(rng, 1, 1.35);
    this.sheet(9, 13, (t, u) => {
      const [ph, th] = [t * Math.PI, u * Math.PI * 2];
      const q = r * (1 + 0.13 * Math.sin(th * 2 + k1) * Math.sin(ph) + 0.1 * Math.sin(ph * 3 + k2));
      return [c[0] - Math.cos(ph) * q * long, c[1] + Math.sin(ph) * Math.cos(th) * q, c[2] + Math.sin(ph) * Math.sin(th) * q];
    }, { mat: MAT.bead, seed, give: () => give, heat: () => 1, ao: () => 1 }, true);
  }

  done(tips: number[]): Body {
    return { corners: new Uint8Array(this.bytes, 0, this.n * STRIDE), index: Uint16Array.from(this.index), tips: Float32Array.from(tips) };
  }
}

/** Smooth random waves round a circle, about -1..1. */
function ragged(rng: Rng, waves: readonly number[]): (u: number) => number {
  const parts = waves.map((w) => [w, between(rng, 0, 6.28), between(rng, 0.6, 1)] as const);
  return (u) => parts.reduce((sum, [w, ph, k], i) => sum + (Math.sin(u * 6.2832 * w + ph) * k) / (1 + i * 0.75), 0) / 1.5;
}

/** A strand's way: starts along `dir`, is pulled to `pull`, wanders. */
function wander(rng: Rng, from: V3, dir: V3, pull: V3, length: number, steps: number, wild: number): V3[] {
  const out: V3[] = [from];
  let d = unit(dir);
  let turn: V3 = [between(rng, -1, 1) * wild, between(rng, -1, 1) * wild, between(rng, -1, 1) * wild];
  for (let i = 0; i < steps; i++) {
    d = unit(add(add(d, pull, 1 / steps), turn, 1 / steps));
    if (i % 3 === 2) turn = add(turn, [between(rng, -1, 1), between(rng, -1, 1), between(rng, -1, 1)], wild * 0.9);
    out.push(add(out[i], d, length / steps));
  }
  return out;
}

export interface Break {
  seed: number;
  /** Where the slit is (rad round the cable; a quarter turn faces the viewer), how far up it runs and how wide it gapes. */
  slit: number;
  slitTop: number;
  gape: number;
  /** Where the sheath ends. */
  hem: number;
  /** Where each core's insulation ends. */
  cores: readonly [number, number, number];
  /** Which way the braid's pigtail hangs. */
  tail: number;
}
export const BREAKS: readonly [Break, Break] = [
  { seed: 11, slit: 1.95, slitTop: -4.4, gape: 0.78, hem: -1.75, cores: [-0.5, -0.95, -0.72], tail: 2.6 },
  { seed: 29, slit: 1.1, slitTop: -3.5, gape: 0.95, hem: -1.5, cores: [-0.85, -0.42, -0.65], tail: 5.4 },
];

function sheath(b: Builder, rng: Rng, br: Break): void {
  const hemShape = ragged(rng, [2, 5, 11, 17]);
  const lift = ragged(rng, [2, 3]);
  const jag = ragged(rng, [1.3, 3.1, 7.7]);
  const open = (s: number) => br.gape * smoothstep(br.slitTop, br.hem, s) ** 1.25;
  const lip = (u: number, s: number) => {
    const wide = Math.PI * 2 - 2 * open(s);
    return [Math.exp(-(((u * wide) / 0.55) ** 2)), Math.exp(-((((1 - u) * wide) / 0.42) ** 2))] as const;
  };
  const end = (u: number) => {
    const [l, r] = lip(u, br.hem);
    return br.hem + 0.13 * hemShape(u) - 0.5 * l - 0.28 * r;
  };
  const at = (deep: number) => (s: number, u: number): V3 => {
    const t = smoothstep(br.slitTop, br.hem, s);
    const o = open(s) + (t > 0 ? 0.05 * t * jag(s * 0.4) : 0);
    const w = br.slit + o + u * (Math.PI * 2 - 2 * o);
    const [l, r] = lip(u, s);
    // The lips curl outwards, one far more than the other.
    const out = t * t * (0.3 * l + 0.14 * r) + 0.05 * t ** 4 * (1 + lift(u));
    const rad = 0.5 - deep + out + 0.006 * Math.sin(s * 2.1 + 5 * u);
    const lean = w + 0.32 * t * t * (l * -1 + r * 0.55);
    return [s, Math.cos(lean) * rad, Math.sin(lean) * rad];
  };
  const thick = 0.092;
  const rows = 74;
  const cols = 45;
  // Coarse far up, fine where it is broken.
  const along = (t: number, u: number, top: number) => {
    const k = t < 0.42 ? lerp(top, -5, t / 0.42) : lerp(-5, end(u), ((t - 0.42) / 0.58) ** 0.86);
    return k;
  };
  const place = (_t: number, u: number, p: V3) => [(br.slit + u * Math.PI * 2) / (Math.PI * 2), p[0]] as const;
  const outer = at(0);
  const inner = at(thick);
  b.sheet(rows, cols, (t, u) => outer(along(t, u, -REACH), u), { mat: MAT.rubber, uv: place, seed: br.seed / 40 }, false);
  const deepAt = (t: number, u: number) => lerp(br.slitTop - 0.5, end(u), t);
  b.sheet(26, cols, (t, u) => inner(deepAt(t, u), u), { mat: MAT.torn, uv: place, ao: (t) => 0.12 + 0.55 * t * t, seed: 0.2 }, false, true);
  // The torn thickness of it: round the hem and up both sides of the slit.
  b.sheet(4, cols, (t, u) => {
    const s = end(u);
    const [p, q] = [outer(s, u), inner(s, u)];
    const m: V3 = [lerp(p[0], q[0], t) + Math.sin(t * Math.PI) * 0.035, lerp(p[1], q[1], t), lerp(p[2], q[2], t)];
    return m;
  }, { mat: MAT.torn, uv: place, ao: (t) => 1 - 0.4 * t, seed: 0.9 }, false);
  for (const u of [0, 1]) {
    const line = (t: number, v: number): V3 => {
      const s = lerp(br.slitTop + 0.15, end(u), t);
      const [p, q] = [outer(s, u), inner(s, u)];
      return [s, lerp(p[1], q[1], v), lerp(p[2], q[2], v)];
    };
    b.sheet(26, 3, line, { mat: MAT.torn, uv: (t, v) => [v * 0.1, t * 3], ao: (_t, v) => 1 - 0.45 * v, seed: 0.9 }, false, u === 1);
  }
}

function braid(b: Builder, rng: Rng, br: Break): void {
  const jag = ragged(rng, [3, 7, 13]);
  const stop = br.hem + 0.5;
  const end = (u: number) => stop + 0.13 * jag(u);
  const at = (s: number, u: number): V3 => {
    const t = smoothstep(br.hem - 0.6, stop, s);
    const r = 0.4 + 0.03 * t * Math.sin(u * 6.28 * 3 + 1) - 0.05 * t;
    const w = u * Math.PI * 2;
    return [s, Math.cos(w) * r, Math.sin(w) * r];
  };
  b.sheet(24, 33, (t, u) => at(lerp(br.slitTop - 0.4, end(u), t), u), { mat: MAT.braid, uv: (_t, u, p) => [u, p[0]], ao: (t) => 0.35 + 0.65 * smoothstep(0.1, 0.75, t) }, true);
  // Wires come out of its edge in tufts, bent back and outwards.
  const tufts = 11;
  for (let k = 0; k < tufts; k++) {
    const u = (k + between(rng, -0.3, 0.3)) / tufts;
    const w = u * Math.PI * 2;
    const from = at(end(((u % 1) + 1) % 1) - 0.06, u);
    const side: V3 = [0, Math.cos(w), Math.sin(w)];
    const back = between(rng, -0.7, 0.35);
    const length = between(rng, 0.3, 0.85);
    const many = 3 + Math.floor(rng() * 3);
    for (let i = 0; i < many; i++) {
      const off: V3 = [0, -Math.sin(w) * (i - many / 2) * 0.03, Math.cos(w) * (i - many / 2) * 0.03];
      const pull: V3 = [back * 1.6, side[1] * between(rng, 0.9, 1.7), side[2] * between(rng, 0.9, 1.7)];
      const path = wander(rng, add(from, off), [1, side[1] * 0.35, side[2] * 0.35], pull, length * between(rng, 0.6, 1.1), 8, 0.7);
      b.rod(path, (t) => 0.021 * (1 - 0.2 * t), 5, { mat: MAT.steel, seed: rng(), ao: (t) => 0.45 + 0.55 * t, give: (t) => 0.6 * t * t });
    }
  }
  // Most of one side was twisted together and hangs off in a tail.
  const w = br.tail;
  const root: V3 = [stop - 0.12, Math.cos(w) * 0.4, Math.sin(w) * 0.4];
  const spine = wander(rng, root, [0.75, Math.cos(w), Math.sin(w)], [0.9, Math.cos(w) * 0.35, Math.sin(w) * 0.35], 1.5, 14, 0.35);
  for (let i = 0; i < 9; i++) {
    const ph = (i / 9) * Math.PI * 2;
    const stopAt = 11 + Math.floor(rng() * 4);
    const path = spine.slice(0, stopAt).map((p, j): V3 => {
      const t = j / 14;
      const r = 0.05 + 0.1 * (1 - smoothstep(0, 0.22, t)) + 0.16 * smoothstep(0.68, 1, t) * (0.4 + 0.6 * Math.abs(Math.sin(i * 2.3)));
      const a = ph + t * 7;
      return [p[0] + Math.cos(a) * r * 0.5, p[1] + Math.cos(a) * r, p[2] + Math.sin(a) * r];
    });
    b.rod(path, () => 0.02, 5, { mat: MAT.steel, seed: rng(), ao: (t) => 0.6 + 0.4 * t, give: (t) => t * t * 0.7 });
  }
}

function cores(b: Builder, rng: Rng, br: Break, tips: number[]): void {
  for (let k = 0; k < 3; k++) {
    const lay = (k / 3) * Math.PI * 2 + br.seed;
    const stop = br.cores[k];
    const spread = between(rng, 0.16, 0.26);
    const middle = (s: number): V3 => {
      const w = lay + s * 1.15;
      const t = smoothstep(br.hem + 0.2, 0, s);
      const r = 0.2 + spread * t * t;
      return [s, Math.cos(w) * r, Math.sin(w) * r];
    };
    const top = br.slitTop - 0.2;
    const path = Array.from({ length: 24 }, (_, i) => middle(lerp(top, stop, i / 23)));
    const n = path.length - 1;
    // Closing in at the end: the cut face of the insulation.
    path.push(add(path[n], [0.004, 0, 0]), add(path[n], [0.006, 0, 0]));
    b.rod(path, (t) => (t > 0.985 ? 0.112 : t > 0.945 ? 0.148 : 0.16 + 0.004 * Math.sin(t * 40 + k)), 14, { mat: MAT.core, seed: (k + 0.5) / 3, ao: (t) => 0.2 + 0.8 * smoothstep(0.45, 0.85, t) });

    const axis = unit(add(middle(stop + 0.05), middle(stop - 0.05), -1));
    const base = middle(stop - 0.04);
    const e1 = unit(cross(axis, [0.2, 0.5, 0.84]));
    const e2 = cross(axis, e1);
    const outward: V3 = unit([0, base[1], base[2]]);
    const strands = 13;
    let lump: V3 | null = null;
    for (let i = 0; i < strands; i++) {
      const ring = i < 4 ? 0.036 : 0.088;
      const w = i < 4 ? (i / 4) * 6.283 : ((i - 4) / 9) * 6.283;
      const place = (turn: number): V3 => add([e1[0] * Math.cos(w + turn), e1[1] * Math.cos(w + turn), e1[2] * Math.cos(w + turn)], e2, Math.sin(w + turn));
      const packed = between(rng, 0.12, 0.3);
      const laid = [0, 0.33, 0.66, 1].map((t) => add(add(base, axis, packed * t), place(t * 1.1), ring * (1 + 0.15 * t)));
      const off = place(1.1);
      const fan = ring / 0.088;
      const dir = add(add(axis, off, 0.3 * fan), outward, 0.12);
      const length = between(rng, 0.5, 1.25) * (rng() < 0.22 ? 0.5 : 1);
      const pull = add(add([between(rng, -0.1, 0.4), 0, 0], off, between(rng, 0.05, 0.95) * fan), outward, between(rng, -0.1, 0.5));
      const free = wander(rng, laid[3], dir, pull, length, 11, 0.3);
      // Some were bent hard when it tore.
      if (rng() < 0.3) {
        const at = 4 + Math.floor(rng() * 4);
        const to: V3 = [between(rng, -0.5, 0.2), between(rng, -0.6, 0.6), between(rng, -0.6, 0.6)];
        for (let j = at + 1; j < free.length; j++) free[j] = add(free[j], to, ((j - at) / 11) * 0.7);
      }
      const melted = rng() < 0.16;
      const welded = i > 9 && lump !== null;
      if (welded && lump) {
        // Ran together with its neighbours.
        const to = lump;
        free.forEach((p, j) => {
          const t = smoothstep(0.35, 1, j / 11);
          free[j] = add(add([0, 0, 0], p, 1 - t), to, t);
        });
      }
      const whole = [...laid.slice(0, 3), ...free];
      const thick = between(rng, 0.029, 0.037);
      b.rod(whole, (t) => thick * (melted ? 1 + 0.35 * smoothstep(0.8, 1, t) : 1 - 0.35 * smoothstep(0.9, 1, t)), 7, { mat: MAT.copper, seed: rng(), ao: (t) => 0.42 + 0.58 * smoothstep(0, 0.4, t) * (0.7 + 0.3 * fan), give: (t) => smoothstep(0.1, 1, t) ** 2, heat: (t) => smoothstep(0.5, 1, t) });
      const tip = free[free.length - 1];
      if (i === 9) lump = tip;
      if (melted || i === 9) b.bead(tip, i === 9 ? 0.074 : between(rng, 0.044, 0.058), rng, 1, rng());
      if (!welded) tips.push(tip[0], tip[1], tip[2], 1);
    }
  }
}

/** Builds one broken end a part at a time (see beast-case/piecemeal: never in one go). */
export function* buildBody(br: Break): Generator<void, Body, void> {
  const b = new Builder();
  const rng = createRng(br.seed);
  const tips: number[] = [];
  sheath(b, rng, br);
  yield;
  braid(b, rng, br);
  yield;
  cores(b, rng, br, tips);
  yield;
  return b.done(tips);
}
