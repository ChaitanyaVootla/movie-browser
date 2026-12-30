/**
 * The wall: courses of blocks, every block broken beforehand into pieces that fit each other exactly, in two layers
 * one behind the other. A piece at rest is part of a smooth wall; a piece that lets go takes just its own shape along.
 */
import { createRng } from "../kit";
import { breachAt, seenAt, type Scene } from "./layout";

type Rng = () => number;
export type Pt = readonly [x: number, y: number];

export interface Block {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  row: number;
  seed: number;
}

export interface Piece {
  block: number;
  /** 0 = the face of the wall, 1 = behind it. */
  deep: 0 | 1;
  /** Its middle, z towards the eye. */
  x: number;
  y: number;
  z: number;
  /** Mean radius. */
  r: number;
  /** Its outline from the front, turning one way. */
  rim: Pt[];
  /** Broken out from the first moment on: the hole round him. */
  gone: boolean;
}

/** Share of the thickness that belongs to the face. */
export const FACE_SHARE = 0.42;

export function blocksOf(s: Pick<Scene, "width" | "height" | "s">, size: number, rng: Rng): Block[] {
  const u = s.s * size;
  const out: Block[] = [];
  let y = -rng() * 46 * u - 8;
  for (let row = 0; y < s.height + 4; row++) {
    const h = (78 + rng() * 40) * u;
    let x = -20 - rng() * 150 * u;
    while (x < s.width + 20) {
      const w = (118 + rng() * 118) * u;
      out.push({ x0: x, y0: y, x1: x + w, y1: y + h, row, seed: rng() });
      x += w;
    }
    y += h;
  }
  return out;
}

/** The part of `poly` nearer to `a` than to `b`. */
function nearer(poly: Pt[], a: Pt, b: Pt): Pt[] {
  const [nx, ny] = [b[0] - a[0], b[1] - a[1]];
  const c = (nx * (a[0] + b[0]) + ny * (a[1] + b[1])) / 2;
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const [p, q] = [poly[i], poly[(i + 1) % poly.length]];
    const [dp, dq] = [nx * p[0] + ny * p[1] - c, nx * q[0] + ny * q[1] - c];
    if (dp <= 0) out.push(p);
    if (dp < 0 !== dq < 0 && dp !== dq) {
      const t = dp / (dp - dq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

const snap = (v: number) => Math.round(v * 16) / 16;
const mix = (a: number, b: number, seed: number) => {
  let h = Math.imul(Math.round(a * 16), 374761393) ^ Math.imul(Math.round(b * 16), 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/**
 * A crack from a to b, a without b. It does not run straight, and it runs the same way from both sides, so that two
 * pieces fit.
 */
export function crack(a: Pt, b: Pt, step: number): Pt[] {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.min(9, Math.round(long / step)));
  if (n < 2) return [a];
  const flip = a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);
  const [p, q] = flip ? [b, a] : [a, b];
  const [nx, ny] = [-(q[1] - p[1]) / long, (q[0] - p[0]) / long];
  const inner: Pt[] = [];
  const lean = (mix(p[0] + q[0], p[1] + q[1], 5) - 0.5) * long * 0.16;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const off = lean * Math.sin(Math.PI * t) + (mix(p[0] + q[0] + i, p[1] + q[1] - i, 9) - 0.5) * Math.min(step * 0.62, long * 0.2);
    inner.push([p[0] + (q[0] - p[0]) * t + nx * off, p[1] + (q[1] - p[1]) * t + ny * off]);
  }
  if (flip) inner.reverse();
  return [a, ...inner];
}

/** How far a joint strays from the ruler at place `t` of `n` steps; nothing at both ends. */
const stray = (a: number, b: number, t: number, n: number, much: number): number => {
  const i = Math.min(n - 1, Math.max(0, Math.floor(t)));
  const at = (k: number) => (k <= 0 || k >= n ? 0 : (mix(a, b + k * 3, 21) - 0.5) * 2 * much);
  return at(i) + (at(i + 1) - at(i)) * (t - i);
};

/** Joints are not straight either: both neighbours move a point on them by the same amount. */
function offRuler(b: Block, [x, y]: Pt, u: number): Pt {
  const near = (p: number, q: number) => Math.abs(p - q) < 0.1;
  if (near(y, b.y0) || near(y, b.y1)) {
    // Along a course it goes on over all blocks.
    const line = near(y, b.y0) ? b.y0 : b.y1;
    return [x, snap(y + stray(line, 0, (x + 400) / (13 * u), 4000, 3.6 * u))];
  }
  if (near(x, b.x0) || near(x, b.x1)) {
    const n = Math.max(2, Math.round((b.y1 - b.y0) / (12 * u)));
    return [snap(x + stray(near(x, b.x0) ? b.x0 : b.x1, b.y0, ((y - b.y0) / (b.y1 - b.y0)) * n, n, 4.4 * u)), y];
  }
  return [x, y];
}

/** The points between a and b on a joint, where it bends. */
function alongJoint(b: Block, a: Pt, c: Pt, u: number): Pt[] {
  const flat = a[1] === c[1];
  const [p, q] = flat ? [a[0], c[0]] : [a[1], c[1]];
  const n = Math.max(2, Math.round((b.y1 - b.y0) / (12 * u)));
  const step = flat ? 13 * u : (b.y1 - b.y0) / n;
  const from = flat ? -400 : b.y0;
  const out: Pt[] = [a];
  const [lo, hi] = [Math.min(p, q), Math.max(p, q)];
  const inner: Pt[] = [];
  for (let k = Math.ceil((lo - from) / step + 0.02); from + k * step < hi - 0.02 * step; k++) inner.push(flat ? [from + k * step, a[1]] : [a[0], from + k * step]);
  if (p > q) inner.reverse();
  out.push(...inner);
  return out.map((v) => offRuler(b, v, u));
}

function cellsIn(b: Block, cell: number, rng: Rng): Pt[][] {
  const [w, h] = [b.x1 - b.x0, b.y1 - b.y0];
  const n = Math.max(3, Math.round((w * h) / (cell * cell)));
  const seeds: Pt[] = [];
  for (let i = 0; i < n; i++) {
    // The best of a few throws, now and then the first one: large pieces and small ones side by side.
    let best: Pt = [0, 0];
    let far = -1;
    for (let k = rng() < 0.3 ? 5 : 0; k < 6; k++) {
      const p: Pt = [b.x0 + rng() * w, b.y0 + rng() * h];
      const d = Math.min(1e9, ...seeds.map((s) => Math.hypot(s[0] - p[0], s[1] - p[1])));
      if (d > far) [best, far] = [p, d];
    }
    seeds.push(best);
  }
  const out: Pt[][] = [];
  for (const a of seeds) {
    let poly: Pt[] = [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]];
    for (const o of seeds) if (o !== a) poly = nearer(poly, a, o);
    const clean: Pt[] = [];
    for (const [x, y] of poly) {
      const p: Pt = [snap(x), snap(y)];
      const last = clean[clean.length - 1];
      if (!last || last[0] !== p[0] || last[1] !== p[1]) clean.push(p);
    }
    if (clean.length > 1 && clean[0][0] === clean[clean.length - 1][0] && clean[0][1] === clean[clean.length - 1][1]) clean.pop();
    if (clean.length > 2) out.push(clean);
  }
  return out;
}

export interface Wall {
  blocks: Block[];
  pieces: Piece[];
}

/** Stone that nothing holds cannot stay up: what does not hang together with the edge of the picture is broken out too. */
export function dropLoose(pieces: Piece[], s: Pick<Scene, "width" | "height" | "s">): void {
  const held = pieces.map((p) => !p.gone && (p.x < 40 * s.s || p.y < 34 * s.s || p.x > s.width - 34 * s.s || p.y > s.height - 34 * s.s));
  const todo = held.flatMap((h, i) => (h ? [i] : []));
  for (let i = todo.pop(); i !== undefined; i = todo.pop()) {
    const a = pieces[i];
    pieces.forEach((b, j) => {
      if (held[j] || b.gone || Math.abs(a.x - b.x) > 90 * s.s || Math.hypot(a.x - b.x, a.y - b.y) > (a.r + b.r) * 1.08) return;
      held[j] = true;
      todo.push(j);
    });
  }
  pieces.forEach((p, i) => (p.gone ||= !held[i]));
}

/** The same wall for everybody. Pieces that lie well inside the hole round him are not even made. */
export function* buildWall(s: Scene, size: number, seed = 7): Generator<void, Wall, void> {
  const rng = createRng(seed);
  const all = blocksOf(s, size, rng);
  const blocks: Block[] = [];
  const pieces: Piece[] = [];
  const u = s.s * size;
  for (const b of all) {
    const rough = (rng() - 0.5) * 0.13;
    const index = blocks.length;
    let used = false;
    for (const deep of [0, 1] as const) {
      for (const poly of cellsIn(b, (deep ? 43 : 34) * u, rng)) {
        const rim: Pt[] = [];
        for (let i = 0; i < poly.length; i++) {
          const [p, q] = [poly[i], poly[(i + 1) % poly.length]];
          const joint = (p[0] === q[0] && (Math.abs(p[0] - b.x0) < 0.1 || Math.abs(p[0] - b.x1) < 0.1)) || (p[1] === q[1] && (Math.abs(p[1] - b.y0) < 0.1 || Math.abs(p[1] - b.y1) < 0.1));
          rim.push(...(joint ? alongJoint(b, p, q, u) : crack(offRuler(b, p, u), offRuler(b, q, u), 14 * u)));
        }
        const x = rim.reduce((a, p) => a + p[0], 0) / rim.length;
        const y = rim.reduce((a, p) => a + p[1], 0) / rim.length;
        // Whole blocks hold together a little: some stick out into the hole, some are missing.
        // Its far side is seen nearer to him than it stands: what counts is where the eye finds it.
        const far = seenAt(s.cam, x, y, deep ? -s.thick : -s.thick * FACE_SHARE);
        const e = Math.min(breachAt(s.breach, x, y), breachAt(s.breach, far.x, far.y) + (deep ? 0.03 : 0.08)) + rough + 0.11 * Math.sin(x * 0.031 / u + 2 * Math.sin(y * 0.023 / u)) * Math.sin(y * 0.043 / u + 1) + (rng() - 0.5) * 0.07;
        const gone = e < (deep ? 0.98 : 1.05);
        if (gone && e < 0.8) continue;
        used = true;
        const front = deep ? -s.thick * FACE_SHARE : 0;
        const back = deep ? -s.thick : -s.thick * FACE_SHARE;
        pieces.push({ block: index, deep, x, y, z: (front + back) / 2, r: rim.reduce((a, p) => a + Math.hypot(p[0] - x, p[1] - y), 0) / rim.length, rim, gone });
      }
    }
    if (used) blocks.push(b);
    yield;
  }
  dropLoose(pieces, s);
  return { blocks, pieces };
}

/** Numbers a corner: rest place, normal, what it belongs to (0 face, 1 broken side, 2 back), which piece. */
export const CORNER = 8;

type Spot = readonly [x: number, y: number, z: number];

/** Every piece as triangles, in one long list. */
export function* meshOf(s: Pick<Scene, "thick" | "s">, pieces: readonly Piece[]): Generator<void, Float32Array, void> {
  let corners = 0;
  for (const p of pieces) corners += p.rim.length * (p.deep ? 30 : 24);
  const out = new Float32Array(corners * CORNER);
  let o = 0;
  const put = (v: Spot, nx: number, ny: number, nz: number, kind: number, id: number) => {
    out.set([v[0], v[1], v[2], nx, ny, nz, kind, id], o);
    o += CORNER;
  };
  /** One flat facet; its normal points away from `inside`. */
  const facet = (a: Spot, b: Spot, c: Spot, inside: Spot, kind: number, id: number) => {
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const out2 = nx * (a[0] - inside[0]) + ny * (a[1] - inside[1]) + nz * (a[2] - inside[2]) < 0 ? -1 : 1;
    const long = (Math.hypot(nx, ny, nz) || 1) * out2;
    // Worn, not cut like glass: each corner leans a little the way the whole piece is round.
    [nx, ny, nz] = [nx / long, ny / long, nz / long];
    for (const v of [a, b, c]) {
      const [rx, ry, rz] = [v[0] - inside[0], v[1] - inside[1], (v[2] - inside[2]) * 0.7];
      const k = 0.5 / (Math.hypot(rx, ry, rz) || 1);
      put(v, nx + rx * k, ny + ry * k, nz + rz * k, kind, id);
    }
  };
  const cut = -s.thick * FACE_SHARE;
  const u = s.s;
  // The break between the two layers is a landscape of broad steps, the same seen from both of them.
  const land = (x: number, y: number) => {
    const [a, b] = [x / u, y / u];
    return cut + s.thick * (0.09 * Math.sin(a * 0.041 + 1.3 * Math.sin(b * 0.027)) + 0.08 * Math.sin(b * 0.063 + a * 0.021) + 0.065 * Math.sin(a * 0.13 + 2 * Math.sin(b * 0.071)) * Math.sin(b * 0.11 + 1));
  };
  // A break does not go straight through the stone, it swells and draws in. Neighbouring corners go together: broad
  // blunt planes, no splinters. It hangs on the place alone, so both sides of it fit.
  const deeper = (q: Pt, front: number, back: number, k: 1 | 2): Spot => {
    const [a, b] = [q[0] / u, q[1] / u];
    const far = 6.5 * u;
    const dx = Math.sin(a * 0.083 + b * 0.031 + k * 2.1) + 0.45 * Math.sin(b * 0.19 - a * 0.05 + k * 4.3);
    const dy = Math.sin(b * 0.079 - a * 0.037 + k * 3.7) + 0.45 * Math.sin(a * 0.17 + b * 0.06 + k * 1.9);
    return [q[0] + dx * far * 0.7, q[1] + dy * far * 0.7, front + (back - front) * ((k === 1 ? 0.26 : 0.66) + 0.1 * Math.sin(a * 0.11 + b * 0.13 + k))];
  };
  for (let id = 0; id < pieces.length; id++) {
    const p = pieces[id];
    const n = p.rim.length;
    const front = (x: number, y: number) => (p.deep ? land(x, y) : 0);
    const back = (x: number, y: number) => (p.deep ? -s.thick : land(x, y));
    const [cf, cb] = [front(p.x, p.y), back(p.x, p.y)];
    const mid: Spot = [p.x, p.y, (cf + cb) / 2];
    const top: Spot = [p.x, p.y, cf];
    const rings = p.rim.map((q): Spot[] => {
      const [f, b] = [front(...q), back(...q)];
      return [[...q, f], deeper(q, f, b, 1), deeper(q, f, b, 2), [...q, b]];
    });
    const halfway = p.rim.map((q): Spot => [(q[0] + p.x) / 2, (q[1] + p.y) / 2, front((q[0] + p.x) / 2, (q[1] + p.y) / 2)]);
    /** A corner of the landscape, with the landscape's own slope. */
    const ground = (v: Spot) => {
      const d = 5 * u;
      put(v, (land(v[0] - d, v[1]) - land(v[0] + d, v[1])) / (2 * d), (land(v[0], v[1] - d) - land(v[0], v[1] + d)) / (2 * d), 1, 3, id);
    };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const [a, b] = [rings[i], rings[j]];
      if (p.deep) {
        [top, halfway[i], halfway[j], halfway[i], a[0], b[0], halfway[i], b[0], halfway[j]].forEach(ground);
      } else {
        for (const v of [top, a[0], b[0]]) put(v, 0, 0, 1, 0, id);
      }
      for (const v of [[p.x, p.y, cb] as Spot, b[3], a[3]]) put(v, 0, 0, -1, 2, id);
      for (let k = 0; k < 3; k++) {
        const flip = mix(p.rim[i][0] + p.rim[j][0], p.rim[i][1] + p.rim[j][1], 60 + k) > 0.8;
        if (flip) {
          facet(a[k], b[k], a[k + 1], mid, 1, id);
          facet(b[k], a[k + 1], b[k + 1], mid, 1, id);
        } else {
          facet(a[k], b[k], b[k + 1], mid, 1, id);
          facet(a[k], a[k + 1], b[k + 1], mid, 1, id);
        }
      }
    }
    if (id % 24 === 23) yield;
  }
  return out;
}
