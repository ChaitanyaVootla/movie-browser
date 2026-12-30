/**
 * The run, as one curve: in from the left edge, twice round the title (behind the
 * letters going right, in front of them coming back), off along the light trail that
 * is painted in the still, to the bolt at his ear. Pure.
 */
import { clamp, lerp, smoothstep, type Point, type Rect } from "../kit";
import { detour, type Face } from "./suit";

export interface RunPath {
  /** x, y, depth (1 behind the letters, 0 in front), scale, every STEP px of the distance run. */
  data: Float32Array;
  n: number;
  length: number;
  /** Distance at which the last pass behind the letters starts: the light that stays hangs from here on. */
  trailFrom: number;
  /** Distance at which he leaves the title for the picture. */
  exitFrom: number;
  /** The part the visitor drew (both 0 without one). */
  drawnFrom: number;
  drawnTo: number;
}
export interface PathSample {
  x: number;
  y: number;
  depth: number;
  scale: number;
}
export interface PathInput {
  ink: Rect;
  width: number;
  height: number;
  /** The painted trail in layer space, left to right, the last point on the ear's bolt. */
  trail: Point[];
  /** What the visitor's hand drew: he comes out of the picture, runs it, then once round the title and home. */
  drawn?: readonly Point[];
  /** Never across it. */
  face?: Face;
}

export const STEP = 4;

/** Where the trail is in the still (picture shares), left to right. */
export const PAINTED_TRAIL: readonly (readonly [number, number])[] = [
  [0.06, 0.168],
  [0.16, 0.168],
  [0.27, 0.17],
  [0.38, 0.182],
  [0.48, 0.202],
  [0.545, 0.21],
  [0.591, 0.205],
];
export const EAR = { u: 0.591, v: 0.197, r: 0.032 };

type P = [x: number, y: number, z: number, depth: number, scale: number];

const TAU = Math.PI * 2;
const TURN = 0.05;
const mod = (a: number) => ((a % TAU) + TAU) % TAU;

/** A curve from a to b that leaves and arrives in the given directions (unit x, y). */
function bridge(a: P, da: Point, b: P, db: Point, reach: number, n = 40): P[] {
  const gap = Math.hypot(b[0] - a[0], b[1] - a[1]) * reach;
  const [c1, c2] = [{ x: a[0] + da.x * gap, y: a[1] + da.y * gap }, { x: b[0] - db.x * gap, y: b[1] - db.y * gap }];
  const out: P[] = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    const mix = (p: number, q: number, r: number, s: number) => u * u * u * p + 3 * u * u * t * q + 3 * u * t * t * r + t * t * t * s;
    out.push([mix(a[0], c1.x, c2.x, b[0]), mix(a[1], c1.y, c2.y, b[1]), lerp(a[2], b[2], t), lerp(a[3], b[3], smoothstep(0.3, 0.9, t)), lerp(a[4], b[4], t)]);
  }
  return out;
}
const heading = (a: ArrayLike<number>, b: ArrayLike<number>): Point => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return { x: (b[0] - a[0]) / l, y: (b[1] - a[1]) / l };
};

/** A hand's line without its jitter: even steps, three passes of averaging, the ends kept. */
export function smoothLine(points: readonly Point[], step = 12): Point[] {
  const out: Point[] = points.length ? [points[0]] : [];
  let left = step;
  for (let i = 1; i < points.length; i++) {
    let a = points[i - 1];
    const b = points[i];
    for (let d = Math.hypot(b.x - a.x, b.y - a.y); d >= left; d = Math.hypot(b.x - a.x, b.y - a.y)) {
      a = { x: a.x + ((b.x - a.x) * left) / d, y: a.y + ((b.y - a.y) * left) / d };
      out.push(a);
      left = step;
    }
    left -= Math.hypot(b.x - a.x, b.y - a.y);
  }
  for (let pass = 0; pass < 3; pass++) {
    const was = out.slice();
    for (let i = 1; i < out.length - 1; i++) out[i] = { x: (was[i - 1].x + was[i].x * 2 + was[i + 1].x) / 4, y: (was[i - 1].y + was[i].y * 2 + was[i + 1].y) / 4 };
  }
  return out;
}

export function buildPath({ ink, trail, drawn, face }: PathInput): RunPath {
  const cx = ink.left + ink.width / 2;
  const cy = ink.top + ink.height * 0.54;
  const k = ink.width / 500;
  const rx = ink.width / 2 + 40 * k;
  const rz = 105 * k;
  const ring = (a: number): P => {
    // a = PI at the left end, falling: over the far side first, then back along the near side.
    const far = Math.sin(a);
    const depth = smoothstep(-0.25, 0.25, far);
    return [cx + rx * Math.cos(a), cy - far * (far > 0 ? 17 : 4) * k, rz * far, depth, 0.92 + (far > 0 ? -0.16 : -0.22) * far];
  };
  const last = trail[trail.length - 1];
  const right = ink.left + ink.width;
  // From the far side straight up into the picture when it lies to the right; else round the left end first.
  const toRight = trail.find((p) => p.x > right + 270 * k && p.x < last.x - 60 * k);
  const merge = toRight ?? trail.find((p) => p.x > ink.left + 60 * k) ?? trail[0];
  const leave = toRight ? Math.PI * 0.2 : Math.PI * 0.06;
  const out = toRight ? leave : Math.PI + leave;

  let pts: P[] = [];
  let start = Math.PI * 0.82;
  let [drawnFrom, drawnTo] = [-1, -1];
  // Room for his whole body beside the face.
  const wide = face && { ...face, rx: face.rx + 40 * k, ry: face.ry + 40 * k };
  const clear = (list: P[]): P[] => (wide ? detour(list, ([x, y]) => ({ x, y }), ([, , z, d, s], x, y): P => [x, y, z, d, s], wide, 1) : list);
  const line = drawn ? smoothLine(drawn) : [];
  if (line.length > 3) {
    const run = clear(line.map((p): P => [p.x, p.y, 0, 0, 1]));
    const home: P = [last.x, last.y, 0, 0, 0.42];
    pts = [home, ...clear(bridge(home, { x: -1, y: 0.15 }, run[0], heading(run[0], run[3]), 0.45, 28))];
    drawnFrom = pts.length - 1;
    pts.push(...run.slice(1));
    drawnTo = pts.length - 1;
    const end = run[run.length - 1];
    // In at the end of the title that is nearer: behind the letters from the left, in front of them from the right.
    if (end[0] > cx) start = -Math.PI * 0.15;
    const [r0, r1] = [ring(start), ring(start - TURN)];
    pts.push(...clear(bridge(end, heading(run[run.length - 4], end), r0, heading(r0, r1), 0.5)));
  } else {
    const [jx, jy, jz, , js] = ring(start);
    for (let i = 0; i < 24; i++) pts.push([lerp(ink.left - 330 * k, jx, i / 24), jy + (1 - i / 24) * 10 * k, jz, 1, js]);
  }
  let turns = mod(start - out);
  if (drawnTo < 0) turns += TAU * (toRight ? 2 : 1);
  else if (turns < Math.PI * 1.2) turns += TAU;
  const steps = Math.round(turns / TURN);
  for (let i = 0; i <= steps; i++) pts.push(ring(start - (turns * i) / steps));
  const exitAt = pts.length - 1;
  const lastBehind = pts.length - 1 - Math.round((Math.PI * 1.08 - leave) / TURN);

  const from = pts[exitAt];
  const into: P = [merge.x, merge.y, 0, 1, 0.6];
  pts.push(...bridge(from, heading(pts[exitAt - 1], from), into, { x: 1, y: 0 }, toRight ? 0.46 : 0.55));
  for (const p of trail) if (p.x > merge.x + 1) pts.push([p.x, p.y, 0, 1, clamp(0.6 - (p.x - merge.x) / 2600, 0.4, 0.6)]);
  return measure(pts, [lastBehind, exitAt, drawnFrom, drawnTo]);
}

/** Even steps of the distance run in space (the far and near side run away from the eye at the ends). */
function measure(pts: P[], marks: readonly number[]): RunPath {
  const out: number[] = [];
  let total = 0;
  let need = 0;
  const at = marks.map(() => 0);
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    marks.forEach((m, j) => {
      if (m === i) at[j] = total;
    });
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    while (len > 0 && need <= len) {
      const t = need / len;
      out.push(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[3], b[3], t), lerp(a[4], b[4], t));
      need += STEP;
    }
    need -= len;
    total += len;
  }
  return { data: new Float32Array(out), n: out.length / 4, length: total, trailFrom: at[0], exitFrom: at[1], drawnFrom: at[2], drawnTo: at[3] };
}

/** The path at distance `s` (clamped to its ends). */
export function pathAt(p: RunPath, s: number): PathSample {
  const f = clamp(s / STEP, 0, p.n - 1.001);
  const i = Math.floor(f);
  const t = f - i;
  const a = i * 4;
  const b = a + 4;
  const d = p.data;
  return { x: lerp(d[a], d[b], t), y: lerp(d[a + 1], d[b + 1], t), depth: lerp(d[a + 2], d[b + 2], t), scale: lerp(d[a + 3], d[b + 3], t) };
}

/** Distance run at `t` (0..1 of the run): he is quick from the start and quicker at the end. */
export const runAt = (p: RunPath, t: number): number => p.length * Math.pow(clamp(t, 0, 1), 1.12);
export const runSeconds = (p: RunPath, inkWidth: number): number => clamp(p.length / (inkWidth * 4.1), 1.4, 2.5);
