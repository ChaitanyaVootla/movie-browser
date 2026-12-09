/**
 * A procedural tumbleweed: a loose, slightly lumpy ball of thin dry stems,
 * kept as 3D points (unit sphere) and segments between them.
 *
 * Built like the real plant (Russian thistle): a dozen and a half main stems
 * that leave the broken root near the middle, curve out to the shell and run
 * along it; side twigs that branch off them along the shell; and short spurs
 * poking out of the surface, which give the ball its fuzzy edge. The shell is
 * denser than the core, so the ball reads as a cage you can see into.
 *
 * Pure and deterministic for a seed; the renderer projects it each frame.
 */

export interface TumbleweedModel {
  /** xyz per point, unit-sphere space. */
  points: Float32Array;
  /** Point index pairs. */
  segments: Uint16Array;
  /** 1 / distance from the centre, per point (rotation keeps it; the shading needs it). */
  invLen: Float32Array;
}

/** Mulberry32: small, fast, good enough for shapes and jitter. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type V3 = [number, number, number];

function norm(v: V3): V3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
function cross(a: V3, b: V3): V3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function randomDir(r: () => number): V3 {
  const z = r() * 2 - 1;
  const t = r() * Math.PI * 2;
  const s = Math.sqrt(1 - z * z);
  return [s * Math.cos(t), s * Math.sin(t), z];
}
/** A unit tangent to the sphere at `p`, in a random direction. */
function randomTangent(p: V3, r: () => number): V3 {
  const d = randomDir(r);
  return norm(cross(p, d));
}

/** Rotate `v` about unit axis `k` by angle `a` (Rodrigues). */
function rotate(v: V3, k: V3, a: number): V3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const kv = cross(k, v);
  const d = k[0] * v[0] + k[1] * v[1] + k[2] * v[2];
  return [
    v[0] * c + kv[0] * s + k[0] * d * (1 - c),
    v[1] * c + kv[1] * s + k[1] * d * (1 - c),
    v[2] * c + kv[2] * s + k[2] * d * (1 - c),
  ];
}

export interface ModelOptions {
  /** Main stems from the root. */
  stems: number;
  /** Side twigs per main stem. */
  twigs: number;
  /** Spurs poking out of the shell. */
  spurs: number;
}

export const MODEL_FULL: ModelOptions = { stems: 18, twigs: 4, spurs: 100 };
/** The governor's cheaper mode: about half the segments. */
export const MODEL_LITE: ModelOptions = { stems: 12, twigs: 3, spurs: 50 };

export function buildTumbleweed(seed: number, opts: ModelOptions = MODEL_FULL): TumbleweedModel {
  const r = rng(seed);
  const pts: number[] = [];
  const segs: number[] = [];
  // A lumpy ball: each axis a little different, so it rolls with a gait.
  const sx = 1;
  const sy = 0.86 + r() * 0.1;
  const sz = 0.9 + r() * 0.12;
  const add = (v: V3, rad: number): number => {
    pts.push(v[0] * rad * sx, v[1] * rad * sy, v[2] * rad * sz);
    return pts.length / 3 - 1;
  };
  const line = (a: number, b: number) => segs.push(a, b);

  // The root: where the plant snapped off, a little off centre.
  const root: V3 = [(r() - 0.5) * 0.2, 0.18 + r() * 0.1, (r() - 0.5) * 0.2];
  const rootIdx = pts.length / 3;
  pts.push(root[0], root[1], root[2]);

  /** Walks along the shell from `p` heading `t`, bending as it goes. */
  const shellRun = (start: number, p: V3, t: V3, steps: number, stepAngle: number, radius: number, wiggle: number) => {
    let prev = start;
    let pos = p;
    let dir = t;
    for (let i = 0; i < steps; i++) {
      const axis = norm(cross(pos, dir));
      pos = norm(rotate(pos, axis, stepAngle));
      // Bend: turn the heading about the surface normal.
      dir = norm(rotate(dir, pos, (r() - 0.5) * wiggle));
      // Keep the heading tangent.
      const d = dir[0] * pos[0] + dir[1] * pos[1] + dir[2] * pos[2];
      dir = norm([dir[0] - pos[0] * d, dir[1] - pos[1] * d, dir[2] - pos[2] * d]);
      const rad = radius * (0.94 + r() * 0.12);
      const idx = add(pos, rad);
      line(prev, idx);
      prev = idx;
    }
    return { last: prev, pos, dir };
  };

  for (let s = 0; s < opts.stems; s++) {
    const out = randomDir(r);
    // Out from the root to the shell, in a gentle curve.
    let prev = rootIdx;
    const bendAxis = randomTangent(out, r);
    const outSteps = 4;
    let pos: V3 = out;
    for (let i = 1; i <= outSteps; i++) {
      const f = i / outSteps;
      const curved = norm(rotate(out, bendAxis, (1 - f) * 0.5));
      const rad = 0.16 + f * (0.78 + r() * 0.1);
      const v: V3 = [
        root[0] * (1 - f) + curved[0] * rad,
        root[1] * (1 - f) + curved[1] * rad,
        root[2] * (1 - f) + curved[2] * rad,
      ];
      const idx = pts.length / 3;
      pts.push(v[0] * sx, v[1] * sy, v[2] * sz);
      line(prev, idx);
      prev = idx;
      pos = curved;
    }
    // Then along the shell.
    const heading = randomTangent(pos, r);
    const run = shellRun(prev, pos, heading, 8 + Math.floor(r() * 6), 0.15 + r() * 0.06, 0.92, 0.9);
    // Side twigs off the shell run (and one off the inner stem).
    for (let k = 0; k < opts.twigs; k++) {
      const from = run.last - Math.floor(r() * 8);
      const fi = Math.max(rootIdx + 1, from) * 3;
      const p: V3 = norm([pts[fi], pts[fi + 1], pts[fi + 2]]);
      const t = randomTangent(p, r);
      shellRun(Math.max(rootIdx + 1, from), p, t, 3 + Math.floor(r() * 4), 0.12 + r() * 0.08, 0.86 + r() * 0.12, 1.4);
    }
  }

  // Spurs: short, stiff, poking out past the shell.
  for (let s = 0; s < opts.spurs; s++) {
    const p = randomDir(r);
    const t = randomTangent(p, r);
    const a = add(p, 0.8 + r() * 0.14);
    const tip: V3 = norm([p[0] + t[0] * 0.18, p[1] + t[1] * 0.18, p[2] + t[2] * 0.18]);
    const b = add(tip, 0.98 + r() * 0.16);
    line(a, b);
  }

  const points = new Float32Array(pts);
  const invLen = new Float32Array(points.length / 3);
  for (let i = 0; i < invLen.length; i++) {
    invLen[i] = 1 / (Math.hypot(points[i * 3], points[i * 3 + 1], points[i * 3 + 2]) || 1);
  }
  return { points, segments: new Uint16Array(segs), invLen };
}
