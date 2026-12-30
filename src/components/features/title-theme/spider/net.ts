/** Silk as points and threads that can only pull. Pure; hero px, y DOWN (as it is drawn). */
import { clamp, type Point } from "../kit";

export interface Knot {
  x: number;
  y: number;
  px: number;
  py: number;
  pin: boolean;
}
export interface Thread {
  a: number;
  b: number;
  rest: number;
  cut: boolean;
}
export interface Net {
  knots: Knot[];
  threads: Thread[];
  /** px/s². Silk is so light that air matters more. */
  gravity: number;
  /** Share of its speed a knot loses per second. */
  drag: number;
  spare: number;
}
export const knot = (x: number, y: number, pin = false): Knot => ({ x, y, px: x, py: y, pin });
export const between = (net: Net, a: number, b: number): number => Math.hypot(net.knots[a].x - net.knots[b].x, net.knots[a].y - net.knots[b].y);

const STEP = 1 / 150;
/** Returns the fastest knot, px/s. `hold` = a knot kept at a place (a hand, a foot). */
export function stepNet(net: Net, dt: number, passes: number, hold?: { knot: number; at: Point } | null): number {
  net.spare = Math.min(net.spare + dt, 0.05);
  const keep = Math.exp(-net.drag * STEP);
  let fastest = 0;
  while (net.spare >= STEP) {
    net.spare -= STEP;
    for (const k of net.knots) {
      if (k.pin) continue;
      const [vx, vy] = [(k.x - k.px) * keep, (k.y - k.py) * keep];
      k.px = k.x;
      k.py = k.y;
      k.x += clamp(vx, -30, 30);
      k.y += clamp(vy, -30, 30) + net.gravity * STEP * STEP;
    }
    if (hold) {
      const k = net.knots[hold.knot];
      k.x = hold.at.x;
      k.y = hold.at.y;
    }
    for (let p = 0; p < passes; p++) for (const t of net.threads) {
      if (t.cut) continue;
      const [a, b] = [net.knots[t.a], net.knots[t.b]];
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d <= t.rest || d < 1e-6) continue;
      const wa = a.pin || (hold && hold.knot === t.a) ? 0 : 1;
      const wb = b.pin || (hold && hold.knot === t.b) ? 0 : 1;
      if (!(wa + wb)) continue;
      const k = (d - t.rest) / d / (wa + wb);
      a.x += dx * k * wa;
      a.y += dy * k * wa;
      b.x -= dx * k * wb;
      b.y -= dy * k * wb;
    }
  }
  for (const k of net.knots) if (!k.pin) fastest = Math.max(fastest, Math.abs(k.x - k.px) + Math.abs(k.y - k.py));
  return fastest / STEP;
}
export function push(net: Net, x: number, y: number, reach: number, vx: number, vy: number): void {
  for (const k of net.knots) {
    if (k.pin) continue;
    const w = Math.max(0, 1 - Math.hypot(k.x - x, k.y - y) / reach);
    k.px -= vx * w * STEP;
    k.py -= vy * w * STEP;
  }
}

/** One thread strung between two places: a line it threw, or the lifeline a jump leaves behind. */
export interface Strand {
  net: Net;
  /** Seconds since it was thrown; it flies until `fly`. */
  age: number;
  fly: number;
  life: number;
  /** The thread it goes at, and since when. */
  weak: number;
  broken: number;
  /** Ends that stick with a small disc of silk. */
  discs: boolean;
  seed: number;
  speed: number;
}
const PIECES = 15;
/** `slack` under 1 is a taut line that sings, over 1 one that hangs through. */
export function throwStrand(from: Point, to: Point, rnd: () => number, { slack = 0.985, life = 15, fly = 0.12, discs = true } = {}): Strand {
  const knots: Knot[] = [];
  const far = Math.hypot(to.x - from.x, to.y - from.y);
  const [nx, ny] = [-(to.y - from.y) / (far || 1), (to.x - from.x) / (far || 1)];
  for (let i = 0; i <= PIECES; i++) {
    const t = i / PIECES;
    // It arrives in waves and only then pulls straight.
    const wave = Math.sin(t * Math.PI * 3 + rnd()) * Math.sin(t * Math.PI) * far * 0.018;
    knots.push(knot(from.x + (to.x - from.x) * t + nx * wave, from.y + (to.y - from.y) * t + ny * wave, i === 0 || i === PIECES));
  }
  const threads = Array.from({ length: PIECES }, (_, i): Thread => ({ a: i, b: i + 1, rest: (far / PIECES) * slack, cut: false }));
  return { net: { knots, threads, gravity: 90, drag: 1.5, spare: 0 }, age: 0, fly, life, weak: 3 + Math.floor(rnd() * (PIECES - 6)), broken: -1, discs, seed: rnd() * 100, speed: 0 };
}
/** True while there is anything left of it. */
export function stepStrand(s: Strand, dt: number, held: { knot: number; at: Point } | null): boolean {
  s.age += dt;
  if (s.broken < 0 && s.age > s.life && !held) {
    s.broken = 0;
    s.net.threads[s.weak].cut = true;
    s.net.gravity = 260;
    s.net.drag = 3.2;
    push(s.net, s.net.knots[s.weak].x, s.net.knots[s.weak].y, 60, (s.seed % 1) * 160 - 80, -60);
  }
  if (s.broken >= 0) s.broken += dt;
  s.speed = s.age < s.fly ? 999 : stepNet(s.net, dt, held ? 26 : 8, held);
  return s.broken < 1.7;
}
/** How thin it has worn: 1 = sound, towards 0 as the last seconds run out, then it fades as it falls. */
export const strandHealth = (s: Strand): number => (s.broken >= 0 ? Math.max(0, 0.7 - s.broken / 2.2) : 1 - 0.45 * clamp((s.age - s.life + 3) / 3, 0, 1));
