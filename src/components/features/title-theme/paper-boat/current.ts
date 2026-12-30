/** What the water does under everything that floats: the stream, how it parts round the letters, the eddies behind them, and what the visitor stirs up. Pure. */
import { between, clamp, lerp, smoothstep, type Rng } from "../kit";
import { laneAt, laneHalf, type Brook } from "./brook";

/** A letter's leg in the water: its middle and radius at d = 0. */
export interface Leg {
  x: number;
  r: number;
}
export interface Eddy {
  x: number;
  d: number;
  /** Turning strength, px^2/s; positive runs with the stream on its far side. */
  g: number;
  /** Radius of its core, px. */
  r: number;
  age: number;
  life: number;
}
/** Water set moving by a hand or a splash: a patch that dies away. `out` pushes away from its middle. */
export interface Stir {
  x: number;
  d: number;
  vx: number;
  vd: number;
  out: number;
  r: number;
  left: number;
}
export interface Flow {
  x: number;
  d: number;
}
export interface Current {
  legs: readonly Leg[];
  eddies: Eddy[];
  stirs: Stir[];
  /** The slow one in the corner where the bank opens. */
  pocket: Eddy;
  time: number;
  next: { at: number; side: 1 | -1 }[];
}
export const MOST_EDDIES = 7;
const STIR_LIFE = 0.9;

export function createCurrent(b: Brook, legs: readonly Leg[]): Current {
  const phone = b.phone;
  const X = phone ? b.ink.left + b.ink.width + b.unit * 1.1 : b.lane.from + (b.lane.to - b.lane.from) * 0.42;
  const pocket: Eddy = { x: X, d: laneAt(b, X) + b.unit * (phone ? 0.16 : 0.62), g: 0, r: b.unit * (phone ? 0.3 : 0.62), age: 0, life: Infinity };
  return { legs, eddies: [], stirs: [], pocket, time: 0, next: legs.map((_, i) => ({ at: 0.4 + i * 0.7, side: i % 2 ? 1 : -1 })) };
}

/** Strength of an eddy now: it grows, holds and dies. */
export const eddyNow = (e: Eddy): number => (e.life === Infinity ? e.g : e.g * smoothstep(0, 0.5, e.age) * (1 - smoothstep(e.life * 0.45, e.life, e.age)));

export function stepCurrent(c: Current, b: Brook, dt: number, rng: Rng): void {
  c.time += dt;
  const u = b.speed;
  // The pocket swells and slackens, so what it catches comes free again.
  c.pocket.g = u * c.pocket.r * (0.95 + 0.72 * Math.sin(c.time * 0.37 + 0.6) + 0.2 * Math.sin(c.time * 0.91));
  for (const e of c.eddies) {
    e.age += dt;
    e.x += u * 0.62 * dt;
    e.d += ((laneAt(b, e.x) - laneAt(b, e.x - 4)) / 4) * u * 0.62 * dt;
    e.r += 4 * dt;
  }
  c.eddies = c.eddies.filter((e) => e.age < e.life);
  c.legs.forEach((leg, i) => {
    const n = c.next[i];
    if (!n || (n.at -= dt) > 0 || c.eddies.length >= MOST_EDDIES - 1) return;
    n.at = between(rng, 1.3, 2.4);
    n.side = n.side > 0 ? -1 : 1;
    const r = clamp(leg.r * 1.25, b.unit * 0.12, b.unit * 0.26);
    c.eddies.push({ x: leg.x + leg.r * 1.7, d: n.side * leg.r * 0.8, g: -n.side * u * r * between(rng, 0.75, 1.15), r, age: 0, life: between(rng, 3.2, 4.8) });
  });
  for (const s of c.stirs) s.left -= dt / STIR_LIFE;
  if (c.stirs.some((s) => s.left <= 0)) c.stirs = c.stirs.filter((s) => s.left > 0);
}

export function stir(c: Current, s: Omit<Stir, "left">): void {
  if (c.stirs.length > 7) c.stirs.shift();
  c.stirs.push({ ...s, left: 1 });
}

const whirl = (e: Eddy, X: number, d: number, out: Flow) => {
  const [dx, dd] = [X - e.x, d - e.d];
  const q = dx * dx + dd * dd;
  const v = (eddyNow(e) * (1 - Math.exp(-q / (e.r * e.r)))) / (q + 1);
  out.x -= v * dd;
  out.d += v * dx;
};

/** The water's velocity at a place, px/s, into `out`. */
export function flowAt(c: Current, b: Brook, X: number, d: number, out: Flow): Flow {
  const lane = laneAt(b, X);
  const e = (d - lane) / laneHalf(b, X);
  // Slower where it has more room.
  const u = b.speed * (0.4 + 0.6 * Math.exp(-e * e)) * lerp(1, 0.74, smoothstep(b.lane.from, b.lane.to, X));
  out.x = u;
  // It never runs quite straight: slow pulses go down it, and it swings from side to side.
  const swing = X / (b.unit * 2.1) - c.time * 0.8;
  out.x *= 1 + 0.16 * Math.sin(swing * 1.7 + d / b.unit);
  // Along the bend, and gently back to the middle.
  out.d = u * (laneAt(b, X + 6) - laneAt(b, X - 6)) * (1 / 12) - b.speed * (0.1 * clamp(e, -1.6, 1.6) - 0.17 * Math.sin(swing));
  for (const leg of c.legs) {
    const a = leg.r * 1.5;
    const dx = X - leg.x;
    const q = Math.max(dx * dx + d * d, a * a);
    const k = (b.speed * a * a) / (q * q);
    out.x -= k * (dx * dx - d * d);
    out.d -= k * 2 * dx * d;
    if (dx > 0) {
      const w = a * 1.1 + dx * 0.1;
      out.x -= u * 0.7 * Math.exp(-(d * d) / (w * w) - dx / (a * 7));
    }
  }
  for (const eddy of c.eddies) whirl(eddy, X, d, out);
  whirl(c.pocket, X, d, out);
  for (const s of c.stirs) {
    const [dx, dd] = [X - s.x, d - s.d];
    const k = Math.exp(-(dx * dx + dd * dd) / (s.r * s.r)) * s.left;
    if (k < 0.01) continue;
    const l = Math.hypot(dx, dd) || 1;
    out.x += (s.vx + (s.out * dx) / l) * k;
    out.d += (s.vd + (s.out * dd) / l) * k;
  }
  return out;
}
