/** One hanging cable while the prop runs: its line, its loose strands, what is hot in it, and how that goes to the GPU. */
import { clamp, type Point, type Rng } from "../kit";
import type { CableSpec } from "./layout";
import { kick, newRod, NODES, stepRod, type Rod } from "./rod";
import type { CableDraw } from "./stage-gl";

export interface Cable {
  spec: CableSpec;
  rod: Rod;
  /** The loose strands trail the end: where they would be, with their speed. */
  soft: Point;
  vsoft: Point;
  /** Shiver of the strands (px), heat of their ends (0..1.3), the surge's place (thicknesses above the end) and strength. */
  shiver: number;
  hot: number;
  surge: number;
  surgeAt: number;
  draw: CableDraw;
  tips: Float32Array | null;
}

export function hangCable(spec: CableSpec): Cable {
  const rod = newRod(spec.curve);
  const c: Cable = {
    spec,
    rod,
    soft: { x: 0, y: 0 },
    vsoft: { x: 0, y: 0 },
    shiver: 0,
    hot: 0,
    surge: 0,
    surgeAt: -20,
    draw: { body: spec.body, d: spec.d, deep: spec.deep, seg: rod.seg, roll: spec.roll, nodes: new Float32Array(NODES * 4), lag: [0, 0, 0, 0], hot: 0, surge: 0, surgeAt: 0 },
    tips: null,
  };
  c.soft = endOf(c);
  return c;
}

export const endOf = (c: Cable): Point => ({ x: c.rod.p[NODES * 2 - 2], y: c.rod.p[NODES * 2 - 1] });

/** Where a point of the broken end is on the layer. */
export function onEnd(c: Cable, s: number, a: number, b: number, give = 0): Point {
  const { p, seg, turn } = c.rod;
  const d = c.spec.d;
  const [x, y] = [p[NODES * 2 - 2], p[NODES * 2 - 1]];
  const [tx, ty] = [(x - p[NODES * 2 - 4]) / seg, (y - p[NODES * 2 - 3]) / seg];
  const w = c.spec.roll + turn;
  const across = a * Math.cos(w) - b * Math.sin(w);
  const near = 1 + (a * Math.sin(w) + b * Math.cos(w)) / 7;
  const lag = c.draw.lag;
  return { x: x + (tx * s + ty * across * near) * d + lag[0] * give, y: y + (ty * s - tx * across * near) * d - lag[1] * give };
}

/** Where bare strand `i` ends now. */
export function strandAt(c: Cable, i: number): Point {
  const t = c.tips;
  return t && t.length > i * 4 ? onEnd(c, t[i * 4], t[i * 4 + 1], t[i * 4 + 2], t[i * 4 + 3]) : onEnd(c, 0.6, 0, 0);
}
/** One of the bare strands, any or the one nearest to a point. */
export function aStrand(c: Cable, rng: Rng, to?: Point): number {
  const n = (c.tips?.length ?? 4) / 4;
  if (!to) return Math.floor(rng() * n);
  let best = 0;
  let least = Infinity;
  for (let i = 0; i < n; i++) {
    const q = strandAt(c, i);
    const far = Math.hypot(q.x - to.x, q.y - to.y) + rng() * c.spec.d * 0.35;
    if (far < least) [least, best] = [far, i];
  }
  return best;
}

/** The blow an arc gives: away from where it went, with a twist. */
export function recoil(c: Cable, to: Point, power: number, rng: Rng): void {
  const e = endOf(c);
  const far = Math.hypot(to.x - e.x, to.y - e.y) || 1;
  const k = power * (300 + 140 * rng());
  const side = (rng() - 0.5) * 0.9;
  const [x, y] = [(e.x - to.x) / far, (e.y - to.y) / far];
  kick(c.rod, (x - y * side) * k, (y + x * side) * k, (rng() - 0.4) * 260 * power, (rng() - 0.5) * 7 * power);
  c.shiver = Math.max(c.shiver, 2.2 * power);
}

/** Moves it on; false once nothing of it moves or glows. */
export function stepCable(c: Cable, dt: number): boolean {
  const moving = stepRod(c.rod, dt);
  const e = endOf(c);
  const steps = Math.max(1, Math.ceil(dt / 0.004));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    c.vsoft.x += ((e.x - c.soft.x) * 1150 - c.vsoft.x * 15) * h;
    c.vsoft.y += ((e.y - c.soft.y) * 1150 - c.vsoft.y * 15) * h;
    c.soft.x += c.vsoft.x * h;
    c.soft.y += c.vsoft.y * h;
  }
  c.shiver *= Math.exp(-dt * 7);
  c.hot *= Math.exp(-dt * 0.95);
  c.surge *= Math.exp(-dt * 1.2);
  if (c.surge > 0.01) c.surgeAt += dt * 30;
  if (c.surgeAt > 5) c.surge = 0;
  if (c.hot < 0.04) c.hot = 0;
  return moving || c.shiver > 0.05 || c.hot > 0 || c.surge > 0.01 || Math.hypot(e.x - c.soft.x, e.y - c.soft.y) > 0.3;
}

/** Fills in what the shader needs. */
export function drawn(c: Cable, height: number): CableDraw {
  const { p, z, seg, turn } = c.rod;
  const { draw, spec } = c;
  for (let i = 0; i < NODES; i++) {
    const f = i / (NODES - 1);
    draw.nodes[i * 4] = p[i * 2];
    draw.nodes[i * 4 + 1] = height - p[i * 2 + 1];
    draw.nodes[i * 4 + 2] = z * f * f;
  }
  const e = endOf(c);
  const most = spec.d * 0.5;
  const speed = Math.hypot(c.rod.v[NODES * 2 - 2], c.rod.v[NODES * 2 - 1]);
  draw.lag = [clamp((c.soft.x - e.x) * 0.8, -most, most), clamp((e.y - c.soft.y) * 0.8, -most, most), 0, Math.min(3, c.shiver + (speed > 500 ? 0.4 : 0))];
  draw.seg = seg;
  draw.roll = spec.roll + turn;
  draw.hot = c.hot;
  draw.surge = c.surge;
  draw.surgeAt = c.surgeAt;
  return draw;
}
