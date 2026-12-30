/** How the spring stands, walks and swings (pure). Coils are counted 0..1 from the foot it left to the foot it goes to; y is down. */
import { clamp, type Point, type Rect } from "../kit/geometry";

/** Turns of the wire, and joints of the sum: two a turn. */
export const TURNS = 44;
export const JOINTS = TURNS * 2 + 1;
/** How much of it stays piled on each foot when it rests as an arch. */
export const PILE = 0.16;

export interface Pose {
  from: Point;
  to: Point;
  /** Shares piled on the two feet. */
  a: number;
  b: number;
  /** Which part of the arch the rest of it fills, 0..PI. */
  lo: number;
  hi: number;
}

export interface Size {
  radius: number;
  /** Height of one turn when they lie on each other. */
  thick: number;
  /** As high as an arch may go. */
  ceiling: number;
}

export const resting = (from: Point, to: Point): Pose => ({ from, to, a: PILE, b: PILE, lo: 0, hi: Math.PI });

/** Four places to stand on the letters, from left to right: the flattest near the middle of each part. */
export function stands(tops: Float32Array | null, ink: Rect, radius: number): Point[] {
  return [[0.02, 0.17], [0.24, 0.42], [0.52, 0.74], [0.83, 0.96]].map(([l, r]) => {
    const middle = ((l + r) / 2) * ink.width;
    let best = { x: middle, y: 0, cost: Infinity };
    if (tops)
      for (let x = Math.round(l * ink.width); x <= r * ink.width; x += 2) {
        const part = Array.from(tops.subarray(Math.max(0, x - Math.round(radius * 0.55)), x + Math.round(radius * 0.55) + 1)).filter(Number.isFinite);
        if (part.length < radius * 0.6) continue;
        const y = part.reduce((m, v) => m + v, 0) / part.length;
        const cost = Math.max(...part) - Math.min(...part) + Math.abs(x - middle) * 0.08;
        if (cost < best.cost) best = { x, y, cost };
      }
    return { x: ink.left + best.x, y: ink.top + best.y };
  });
}

/** One step, 0..1: the hind end comes over onto the front foot, swings on without a stop and lands on the next. */
export const GATHER = 0.46;
export function stepping(from: Point, over: Point, to: Point, t: number): { pose: Pose; back: boolean } {
  if (t < GATHER) {
    const k = t / GATHER;
    const lift = clamp((k - 0.18) / 0.82, 0, 1) ** 1.9 * Math.PI;
    return { back: false, pose: { from, to: over, a: PILE * (1 - clamp(k / 0.3, 0, 1)), b: Math.max(PILE, 1 - (1 - PILE) * (1 - lift / Math.PI)), lo: lift, hi: Math.PI } };
  }
  const k = (t - GATHER) / (1 - GATHER);
  const swing = clamp(k / 0.84, 0, 1);
  // Fast off the pile, slow over the top, and down.
  const reach = clamp(swing + 0.075 * Math.sin(swing * Math.PI * 2), 0, 1);
  return { back: true, pose: { from: over, to, a: 1 - (1 - PILE) * reach, b: PILE * clamp((k - 0.8) / 0.2, 0, 1), lo: 0, hi: Math.PI * reach } };
}

/** Where coil `u` is in a pose. */
export function place({ from, to, a, b, lo, hi }: Pose, u: number, { radius, thick, ceiling }: Size): Point {
  const all = TURNS * thick;
  if (a > 0 && u <= a) return { x: from.x, y: from.y - u * all };
  if (b > 0 && u >= 1 - b) return { x: to.x, y: to.y - (1 - u) * all };
  const at = lo + ((hi - lo) * (u - a)) / Math.max(1e-6, 1 - a - b);
  const [ya, yb] = [from.y - a * all, to.y - b * all];
  const span = Math.abs(to.x - from.x);
  const high = Math.max(radius * 0.9, Math.min(span * 0.72, Math.min(ya, yb) - ceiling - radius));
  const over = (1 - Math.cos(at)) / 2;
  return { x: from.x + (to.x - from.x) * over, y: ya + (yb - ya) * over - high * Math.sin(at) };
}

/** The way round the whole title, once, beginning above `x`; `s` 0..1. */
export function round(ink: Rect, x: number, s: number, r: number): Point {
  const [l, t, w, h] = [ink.left + r * 0.35, ink.top + r * 0.1, ink.width - r * 0.7, ink.height - r * 0.9];
  const c = Math.min(h / 2, r * 2.2);
  const parts: [number, (k: number) => Point][] = [
    [w - 2 * c, (k) => ({ x: l + c + (w - 2 * c) * k, y: t })],
    [(Math.PI / 2) * c, (k) => ({ x: l + w - c + Math.sin((k * Math.PI) / 2) * c, y: t + c - Math.cos((k * Math.PI) / 2) * c })],
    [h - 2 * c, (k) => ({ x: l + w, y: t + c + (h - 2 * c) * k })],
    [(Math.PI / 2) * c, (k) => ({ x: l + w - c + Math.cos((k * Math.PI) / 2) * c, y: t + h - c + Math.sin((k * Math.PI) / 2) * c })],
    [w - 2 * c, (k) => ({ x: l + w - c - (w - 2 * c) * k, y: t + h })],
    [(Math.PI / 2) * c, (k) => ({ x: l + c - Math.sin((k * Math.PI) / 2) * c, y: t + h - c + Math.cos((k * Math.PI) / 2) * c })],
    [h - 2 * c, (k) => ({ x: l, y: t + h - c - (h - 2 * c) * k })],
    [(Math.PI / 2) * c, (k) => ({ x: l + c - Math.cos((k * Math.PI) / 2) * c, y: t + c - Math.sin((k * Math.PI) / 2) * c })],
  ];
  const total = parts.reduce((m, p) => m + p[0], 0);
  let way = (((clamp(x - l - c, 0, w - 2 * c) + s * total) % total) + total) % total;
  for (const [long, at] of parts) {
    if (way <= long) return at(long > 0 ? way / long : 0);
    way -= long;
  }
  return parts[0][1](0);
}

/** The swinging on top of it: every joint hangs on its neighbours and wants home. Waves run through it slowly, as in the real one. */
export class Swing {
  readonly x = new Float32Array(JOINTS);
  readonly y = new Float32Array(JOINTS);
  private readonly vx = new Float32Array(JOINTS);
  private readonly vy = new Float32Array(JOINTS);
  /** The joint in the hand. */
  held = -1;

  push(u: number, wide: number, vx: number, vy: number): void {
    for (let i = 0; i < JOINTS; i++) {
      const k = Math.exp(-(((i / (JOINTS - 1) - u) / wide) ** 2));
      this.vx[i] += vx * k;
      this.vy[i] += vy * k;
    }
  }
  pull(u: number, wide: number, dx: number, dy: number): void {
    for (let i = 0; i < JOINTS; i++) {
      const k = Math.exp(-(((i / (JOINTS - 1) - u) / wide) ** 2));
      this.x[i] += dx * k;
      this.y[i] += dy * k;
      this.vx[i] *= 1 - 0.7 * k;
      this.vy[i] *= 1 - 0.7 * k;
    }
  }
  /** True while it still swings. */
  step(dt: number): boolean {
    let most = 0;
    const n = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / n;
    for (let s = 0; s < n; s++) {
      for (const [p, v] of [[this.x, this.vx], [this.y, this.vy]] as const) {
        for (let i = 0; i < JOINTS; i++) {
          if (i === this.held) continue;
          const [l, r] = [p[Math.max(0, i - 1)], p[Math.min(JOINTS - 1, i + 1)]];
          v[i] += (4200 * (l - 2 * p[i] + r) - 62 * p[i] - 2.5 * v[i]) * h;
        }
        for (let i = 0; i < JOINTS; i++) if (i !== this.held) p[i] += v[i] * h;
      }
    }
    for (let i = 0; i < JOINTS; i++) most = Math.max(most, Math.abs(this.x[i]) + Math.abs(this.y[i]), (Math.abs(this.vx[i]) + Math.abs(this.vy[i])) * 0.1);
    if (most > 0.35) return true;
    for (const p of [this.x, this.y, this.vx, this.vy]) p.fill(0);
    return false;
  }
}
