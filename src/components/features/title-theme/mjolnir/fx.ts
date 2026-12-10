/**
 * The light that lives on the head: the thin thread of blue-white light that
 * crawls over it every 10 to 16 s, and the small sparks that run on it while
 * someone strains at it. Paths are generated pure (seeded) and drawn into the
 * fx canvas, which moves with the hammer (same transform as the sprite), so
 * they are in the hammer's own frame (origin = head centre).
 */

import type { Rng } from "../kit/rng";
import type { HammerDims } from "./shape";

export interface P {
  x: number;
  y: number;
}

/** Pure: a jagged polyline from a to b with `steps` kinks of up to `jitter` px across. */
export function jagged(rng: Rng, a: P, b: P, steps: number, jitter: number): P[] {
  const pts: P[] = [a];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 1; i < steps; i++) {
    const t = i / steps + (rng() - 0.5) * (0.5 / steps);
    const o = (rng() - 0.5) * 2 * jitter;
    pts.push({ x: a.x + dx * t + nx * o, y: a.y + dy * t + ny * o });
  }
  pts.push(b);
  return pts;
}

export interface Bolt {
  main: P[];
  branches: P[][];
  /** Cumulative length at each point of `main` (for the crawl). */
  lengths: number[];
}

/** Pure: a thread across the front of the head, end to end, wandering over the knotwork, with two short forks. */
export function makeBolt(rng: Rng, d: HammerDims): Bolt {
  const W = d.headW;
  const H = d.headH;
  const fromLeft = rng() < 0.5;
  const ax = -W * 0.47;
  const bx = W * 0.47 + d.endD * 0.4;
  const a = { x: fromLeft ? ax : bx, y: (rng() - 0.5) * H * 0.5 };
  const b = { x: fromLeft ? bx : ax, y: (rng() - 0.5) * H * 0.5 };
  const main = jagged(rng, a, b, 14, H * 0.16).map((p) => ({ x: p.x, y: Math.max(-H * 0.44, Math.min(H * 0.44, p.y)) }));
  const branches: P[][] = [];
  for (let k = 0; k < 2; k++) {
    const i = 3 + Math.floor(rng() * (main.length - 6));
    const s = main[i];
    const end = { x: s.x + (rng() - 0.5) * W * 0.25, y: s.y + (rng() < 0.5 ? -1 : 1) * H * (0.2 + rng() * 0.18) };
    branches.push(jagged(rng, s, { x: end.x, y: Math.max(-H * 0.48, Math.min(H * 0.48, end.y)) }, 4, H * 0.06));
  }
  const lengths = [0];
  for (let i = 1; i < main.length; i++) lengths.push(lengths[i - 1] + Math.hypot(main[i].x - main[i - 1].x, main[i].y - main[i - 1].y));
  return { main, branches, lengths };
}

/** Pure: the part of a polyline between two shares of its length. */
export function slice(pts: readonly P[], lengths: readonly number[], from: number, to: number): P[] {
  const total = lengths[lengths.length - 1] || 1;
  const a = Math.max(0, from) * total;
  const b = Math.min(1, to) * total;
  if (b <= a) return [];
  const at = (s: number): P => {
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < s) i++;
    const seg = lengths[i] - lengths[i - 1] || 1;
    const t = (s - lengths[i - 1]) / seg;
    return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t };
  };
  const out: P[] = [at(a)];
  for (let i = 0; i < pts.length; i++) if (lengths[i] > a && lengths[i] < b) out.push(pts[i]);
  out.push(at(b));
  return out;
}

export const BOLT_S = 0.5;

/** The crawl at `t` s: the lit stretch [tail, head] as shares of the path, and its brightness. */
export function boltWindow(t: number): { from: number; to: number; amount: number } | null {
  if (t < 0 || t > BOLT_S) return null;
  const u = t / BOLT_S;
  const head = Math.min(1, u * 1.5);
  const tail = Math.max(0, u * 1.5 - 0.55);
  const amount = Math.sin(Math.PI * u) ** 0.6;
  return { from: tail, to: head, amount };
}

export interface Spark {
  pts: P[];
  born: number;
  life: number;
}

/** Pure: a short arc of light on the head's surface (its edges and its knotwork band). */
export function makeSpark(rng: Rng, d: HammerDims, now: number): Spark {
  const W = d.headW;
  const H = d.headH;
  const r = rng();
  let a: P;
  if (r < 0.35) a = { x: (rng() - 0.5) * W * 0.95, y: -H * 0.5 + rng() * 3 };
  else if (r < 0.55) a = { x: (rng() < 0.5 ? -1 : 1) * W * 0.49, y: (rng() - 0.5) * H * 0.9 };
  else if (r < 0.7) a = { x: (rng() - 0.5) * W * 0.9, y: H * 0.48 };
  else a = { x: (rng() - 0.5) * W * 0.8, y: (rng() - 0.5) * H * 0.34 };
  const len = W * (0.1 + rng() * 0.2);
  const ang = rng() * Math.PI * 2;
  const b = { x: a.x + Math.cos(ang) * len, y: a.y + Math.sin(ang) * len * 0.6 };
  return { pts: jagged(rng, a, b, 3 + Math.floor(rng() * 3), len * 0.22), born: now, life: 0.1 + rng() * 0.14 };
}

function stroke(ctx: CanvasRenderingContext2D, pts: readonly P[], width: number, color: string): void {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

/** A thread of light: a soft glow, a blue body and a white core (additive). */
export function drawThread(ctx: CanvasRenderingContext2D, pts: readonly P[], amount: number, scale: number): void {
  if (pts.length < 2 || amount <= 0.01) return;
  stroke(ctx, pts, 7 * scale, `rgba(120, 180, 255, ${(0.16 * amount).toFixed(3)})`);
  stroke(ctx, pts, 3 * scale, `rgba(170, 214, 255, ${(0.55 * amount).toFixed(3)})`);
  stroke(ctx, pts, 1.1 * scale, `rgba(245, 250, 255, ${(0.95 * amount).toFixed(3)})`);
}

/**
 * Draws the head's light into a cleared fx canvas (hammer frame, origin at
 * the head's centre, already translated). `flicker` is 0.75..1 per frame.
 */
export function drawHeadLight(
  ctx: CanvasRenderingContext2D,
  d: HammerDims,
  bolt: Bolt | null,
  boltT: number,
  sparks: readonly Spark[],
  now: number,
  flicker: number
): void {
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const scale = Math.max(0.7, d.headW / 108);
  const w = bolt ? boltWindow(boltT) : null;
  if (bolt && w) {
    const a = w.amount * flicker;
    drawThread(ctx, slice(bolt.main, bolt.lengths, w.from, w.to), a, scale);
    // The forks light only once the crawl has passed their root.
    for (const br of bolt.branches) {
      const rootX = br[0].x;
      const passed = bolt.main.findIndex((p) => p.x === rootX && p.y === br[0].y);
      const share = passed >= 0 ? bolt.lengths[passed] / (bolt.lengths[bolt.lengths.length - 1] || 1) : 0.5;
      if (share <= w.to && share >= w.from - 0.2) drawThread(ctx, br, a * 0.6, scale * 0.8);
    }
  }
  for (const s of sparks) {
    const age = (now - s.born) / s.life;
    if (age < 0 || age > 1) continue;
    drawThread(ctx, s.pts, (1 - age) * flicker, scale * 0.8);
  }
  ctx.globalCompositeOperation = "source-over";
}
