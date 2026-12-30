/** Lightning between the pieces: jagged paths redrawn a few times while they live, and the sparks of the break. */
import type { Point, Rng } from "../kit";

export interface Arc {
  ends: () => [Point, Point];
  power: number;
  age: number;
  life: number;
  /** Seconds to the next new path. */
  redraw: number;
  /** The middle of the main path. */
  mid: Point;
  /** Main stroke and its twigs, built once per redraw. */
  stem: Path2D | null;
  twigs: Path2D | null;
}
export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
}

/** A jagged path by halving: each middle is thrown sideways by up to `rough` of its span. */
export function jagged(rng: Rng, a: Point, b: Point, rough: number, depth: number): Point[] {
  let pts = [a, b];
  for (let d = 0; d < depth; d++) {
    const next: Point[] = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [p, q] = [pts[i - 1], pts[i]];
      const k = (rng() + rng() - 1) * rough;
      const m = 0.35 + 0.3 * rng();
      next.push({ x: p.x + (q.x - p.x) * m - (q.y - p.y) * k, y: p.y + (q.y - p.y) * m + (q.x - p.x) * k }, q);
    }
    pts = next;
  }
  return pts;
}
export function addArc(arcs: Arc[], ends: Arc["ends"], power: number): void {
  if (arcs.length < 14) arcs.push({ ends, power, age: 0, life: 0.14 + 0.24 * power, redraw: 0, mid: { x: 0, y: 0 }, stem: null, twigs: null });
}
function trace(path: Path2D, pts: readonly Point[]): void {
  pts.forEach((p, i) => (i ? path.lineTo(p.x, p.y) : path.moveTo(p.x, p.y)));
}
/** Steps the arcs; returns their summed light (0..~1.5) and its middle. */
export function stepArcs(arcs: Arc[], dt: number, rng: Rng): { light: number; at: Point | null } {
  let light = 0;
  const at = { x: 0, y: 0 };
  for (let i = arcs.length - 1; i >= 0; i--) {
    const arc = arcs[i];
    arc.age += dt;
    if (arc.age > arc.life) {
      arcs.splice(i, 1);
      continue;
    }
    arc.redraw -= dt;
    if (arc.redraw <= 0) {
      arc.redraw = 0.035 + 0.04 * rng();
      const [a, b] = arc.ends();
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const depth = len > 160 ? 6 : 5;
      const main = jagged(rng, a, b, 0.24, depth);
      arc.mid = main[main.length >> 1];
      trace((arc.stem = new Path2D()), main);
      arc.twigs = new Path2D();
      for (let n = 0; n < (arc.power > 0.5 ? 3 : 1); n++) {
        const p = main[Math.floor(main.length * (0.2 + 0.7 * rng()))];
        const turn = Math.atan2(b.y - a.y, b.x - a.x) + (rng() < 0.5 ? -1 : 1) * (0.4 + 0.8 * rng());
        const l = Math.min(70, len * (0.2 + 0.35 * rng()));
        trace(arc.twigs, jagged(rng, p, { x: p.x + Math.cos(turn) * l, y: p.y + Math.sin(turn) * l }, 0.26, 3));
      }
    }
    const w = arc.power * (1 - (arc.age / arc.life) ** 2);
    light += w;
    at.x += arc.mid.x * w;
    at.y += arc.mid.y * w;
  }
  return { light: Math.min(1.5, light), at: light > 0 ? { x: at.x / light, y: at.y / light } : null };
}
export function addSparks(sparks: Spark[], rng: Rng, x: number, y: number, n: number, size: number): void {
  for (let i = 0; i < n; i++) {
    const a = rng() * 6.283;
    const v = size * (0.6 + 2.6 * rng() ** 2);
    sparks.push({ x: x + Math.cos(a) * size * 0.2, y: y + Math.sin(a) * size * 0.16, vx: Math.cos(a) * v, vy: Math.sin(a) * v - size * 0.4, age: 0, life: 0.4 + rng() * 0.9 });
  }
}
export function stepSparks(sparks: Spark[], dt: number, gravity: number): void {
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.age += dt;
    s.vx *= Math.exp(-dt * 1.7);
    s.vy = s.vy * Math.exp(-dt * 1.7) + gravity * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.age > s.life) sparks.splice(i, 1);
  }
}

/** Widths in px at power 1, faint wide ones first: violet edge, blue body, white core. */
const PASSES = [
  { w: 15, a: 0.07, c: "rgb(150,80,255)" },
  { w: 7, a: 0.16, c: "rgb(80,130,255)" },
  { w: 2.8, a: 0.5, c: "rgb(130,190,255)" },
  { w: 1.15, a: 1, c: "rgb(240,248,255)" },
] as const;
export function paintArcs(ctx: CanvasRenderingContext2D, arcs: readonly Arc[], sparks: readonly Spark[]): void {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const arc of arcs) {
    // Real strokes flicker: bright, dim, bright again, gone.
    const k = arc.age / arc.life;
    const a = (1 - k * k) * (k > 0.3 && k < 0.45 ? 0.45 : 1) * (0.55 + 0.45 * arc.power);
    if (!arc.stem || !arc.twigs) continue;
    const size = 0.45 + 0.65 * arc.power;
    for (const pass of PASSES) {
      ctx.strokeStyle = pass.c;
      ctx.globalAlpha = Math.min(1, pass.a * a);
      ctx.lineWidth = pass.w * size;
      ctx.stroke(arc.stem);
      if (pass.a < 0.1) continue;
      ctx.globalAlpha *= 0.6;
      ctx.lineWidth *= 0.5;
      ctx.stroke(arc.twigs);
    }
  }
  ctx.strokeStyle = "rgb(190,220,255)";
  ctx.lineWidth = 1.1;
  for (const s of sparks) {
    ctx.globalAlpha = 0.9 * (1 - s.age / s.life);
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - s.vx * 0.028, s.y - s.vy * 0.028);
    ctx.stroke();
  }
  ctx.restore();
}
/** A soft blue bloom, painted once and drawn scaled. */
let bloom: HTMLCanvasElement | null = null;
export function paintBloom(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number): void {
  if (alpha < 0.01) return;
  if (!bloom) {
    bloom = document.createElement("canvas");
    bloom.width = bloom.height = 128;
    const c = bloom.getContext("2d");
    if (!c) return;
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(170,205,255,0.55)");
    g.addColorStop(0.25, "rgba(105,150,255,0.24)");
    g.addColorStop(0.6, "rgba(90,90,235,0.07)");
    g.addColorStop(1, "rgba(80,60,220,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  }
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(bloom, x - r, y - r, r * 2, r * 2);
  ctx.restore();
}
