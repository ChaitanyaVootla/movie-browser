/** The way an arc takes: jagged, forked, never the same twice. Everything bright and thin is written as short strokes for the GPU. */
import { between, type Point, type Rng } from "../kit";

/** Per stroke: x0, y0, x1, y1, half width, reach of its glow, colour (below 0 = arc, 0..1 = how hot a spark is), strength. */
export const STROKE = 8;
export const MAX_STROKES = 900;

export interface Strokes {
  data: Float32Array;
  count: number;
}
export const newStrokes = (): Strokes => ({ data: new Float32Array(MAX_STROKES * STROKE), count: 0 });

export function stroke(out: Strokes, x0: number, y0: number, x1: number, y1: number, width: number, glow: number, heat: number, strength: number): void {
  if (out.count >= MAX_STROKES) return;
  out.data.set([x0, y0, x1, y1, width, glow, heat, strength], out.count++ * STROKE);
}

/** The rough shape an arc keeps while it burns (its hot channel); the fine one changes all the time. */
export interface Channel {
  bow: number;
  halves: [number, number];
}
export const newChannel = (rng: Rng): Channel => ({ bow: between(rng, -1, 1), halves: [between(rng, -1, 1), between(rng, -1, 1)] });

/** Hot air rises and wanders: the channel drifts while it burns. */
export function drift(c: Channel, rng: Rng, amount: number): void {
  const pull = (v: number) => Math.max(-1.4, Math.min(1.4, v + between(rng, -amount, amount)));
  c.bow = pull(c.bow);
  c.halves = [pull(c.halves[0]), pull(c.halves[1])];
}

/** Points from `a` to `b`: 2^levels + 1 of them. */
export function crooked(a: Point, b: Point, channel: Channel | null, rng: Rng, levels: number, rough = 0.16): Point[] {
  let pts = [a, b];
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  let reach = rough;
  for (let l = 0; l < levels; l++) {
    const next: Point[] = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [p, q] = [pts[i - 1], pts[i]];
      const given = channel && l === 0 ? channel.bow : channel && l === 1 ? channel.halves[i - 1] : between(rng, -1, 1);
      const off = given * reach;
      const slip = l > 1 ? between(rng, -0.16, 0.16) : 0;
      next.push({ x: (p.x + q.x) / 2 - dy * off + (q.x - p.x) * slip, y: (p.y + q.y) / 2 + dx * off + (q.y - p.y) * slip }, q);
    }
    pts = next;
    reach *= 0.56;
  }
  return pts;
}

export interface Look {
  /** Half width of the core (px), reach of the glow (px), 0..1. */
  width: number;
  glow: number;
  strength: number;
  /** How readily it forks. */
  fork: number;
}

function draw(out: Strokes, pts: readonly Point[], look: Look, taper: number): void {
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const k = 1 - taper * t;
    // Knots where it is hotter: never one even line.
    const knot = 0.72 + 0.62 * Math.abs(Math.sin(i * 1.31 + pts[0].x));
    stroke(out, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, look.width * k * knot, look.glow * (0.6 + 0.4 * k), -1, look.strength * k);
  }
}

/** One arc between two points with its side branches and a weaker twin. */
export function writeBolt(out: Strokes, a: Point, b: Point, channel: Channel, rng: Rng, look: Look): Point[] {
  const far = Math.hypot(b.x - a.x, b.y - a.y);
  const levels = far < 26 ? 3 : far < 90 ? 4 : far < 260 ? 5 : 6;
  const main = crooked(a, b, channel, rng, levels);
  draw(out, main, look, 0);
  if (rng() < 0.75) draw(out, crooked(a, b, { bow: -channel.bow * 0.7 + between(rng, -0.4, 0.4), halves: channel.halves }, rng, levels, 0.2), { ...look, width: look.width * 0.42, glow: look.glow * 0.5, strength: look.strength * 0.55 }, 0);
  if (rng() < 0.55) draw(out, crooked(a, b, { bow: channel.bow + between(rng, -0.5, 0.5), halves: [-channel.halves[1], channel.halves[0]] }, rng, levels, 0.12), { ...look, width: look.width * 0.3, glow: look.glow * 0.4, strength: look.strength * 0.42 }, 0);
  const forks = Math.floor(look.fork * (0.6 + 1.2 * rng()) + rng());
  for (let f = 0; f < forks; f++) {
    const i = 1 + Math.floor(rng() * (main.length - 3));
    const at = main[i];
    const turn = between(rng, 0.35, 1.15) * (rng() < 0.5 ? -1 : 1);
    const l = Math.max(8, far * between(rng, 0.16, 0.46));
    const way = Math.atan2(b.y - a.y, b.x - a.x) + turn;
    const tip = { x: at.x + Math.cos(way) * l, y: at.y + Math.sin(way) * l };
    const side = crooked(at, tip, null, rng, Math.max(2, levels - 1), 0.2);
    draw(out, side, { ...look, width: look.width * 0.6, glow: look.glow * 0.6, strength: look.strength * 0.7 }, 0.85);
    if (rng() < 0.4 && far > 70) {
      const from = side[Math.floor(side.length / 2)];
      const w2 = way - turn * between(rng, 0.5, 1.4);
      draw(out, crooked(from, { x: from.x + Math.cos(w2) * l * 0.45, y: from.y + Math.sin(w2) * l * 0.45 }, null, rng, 2, 0.22), { ...look, width: look.width * 0.4, glow: look.glow * 0.4, strength: look.strength * 0.5 }, 0.9);
    }
  }
  return main;
}
