/** The heap (pure): where the coins lie, how they are dug, slide and come to rest again, and those that fly. Css px. */
import { between, clamp, smoothstep, type Rng } from "../kit";

/** Numbers a coin has in each of the three lists. */
export const EACH = 4;
export const MOST_LOOSE = 170;

export interface Heap {
  /** x, y, radius, how high in the heap (0 deep .. 1 on top). */
  readonly rest: Float32Array;
  /** Which way it looks (x, y), a random number. */
  readonly turn: Float32Array;
  /** Away from its place (x, y), how far it has rolled, how much of it is there. */
  readonly off: Float32Array;
  /** From the back to the front; the last `over` ones lie on the letters' feet. */
  readonly n: number;
  readonly over: number;
}

interface Ground {
  width: number;
  height: number;
  /** Of the push and the way a coin goes: 1 = the desk's. */
  size: number;
  /** How big the still's coins are at this height. */
  radius: (y: number) => number;
  /** 0..1: how many of them lie there. */
  there: (x: number, y: number) => number;
  toLetters: (x: number, y: number) => number;
}

/** Dunes of gold: the slope of the ground. */
function slope(x: number, y: number, size: number): [number, number] {
  const [a, b] = [x / (150 * size), y / (105 * size)];
  return [0.2 * Math.cos(a + 0.8 * Math.sin(b)) + 0.12 * Math.cos(a * 2.3 - b * 1.4 + 2), 0.17 * Math.sin(b * 1.2 + a * 0.7) + 0.1 * Math.cos(b * 2.6 + a)];
}

export function heap(g: Ground, rng: Rng): Heap {
  const all: { key: number; over: boolean; v: number[]; t: number[] }[] = [];
  for (const layer of [0.35, 1]) {
    for (let y = -10; y < g.height + 10; ) {
      const big = g.radius(y);
      for (let x = -big + rng() * big; x < g.width + 60; ) {
        const px = x + between(rng, -0.6, 0.6) * big;
        const py = y + between(rng, -0.6, 0.6) * big;
        const r = g.radius(py) * between(rng, 0.8, 1.04);
        x += big * 1.5;
        if (rng() > g.there(px, py) * 0.66) continue;
        const [sx, sy] = slope(px, py, g.size);
        const lean = rng() < 0.24 ? between(rng, 0.7, 1.5) : 0.55 * rng() ** 1.3;
        const way = rng() * Math.PI * 2;
        // They lie flat, as the still sees them: from the front and a little from above.
        const n = [sx + Math.cos(way) * lean, -0.98 + sy + Math.sin(way) * lean * 0.7, 0.72];
        const l = Math.hypot(...n);
        // Those at the feet of the big letters lie on them.
        const over = layer === 1 && g.toLetters(px, py - 9 * g.size) < -4 * g.size && g.toLetters(px, py + 3 * g.size) > -1;
        all.push({ key: py + layer * big * 1.5 + rng() * big * 0.9, over, v: [px, py, r, layer], t: [n[0] / l, n[1] / l, rng(), 0] });
      }
      y += big * 0.95;
    }
  }
  all.sort((a, b) => Number(a.over) - Number(b.over) || a.key - b.key);
  const [rest, turn, off] = [0, 1, 2].map(() => new Float32Array(all.length * EACH));
  all.forEach((c, i) => {
    rest.set(c.v, i * EACH);
    turn.set(c.t, i * EACH);
    off[i * EACH + 3] = 1;
  });
  return { rest, turn, off, n: all.length, over: all.filter((c) => c.over).length };
}

/** A coin in the air. */
export interface Loose {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** Where it lands. */
  floor: number;
  axis: number;
  angle: number;
  spin: number;
  seed: number;
  age: number;
  /** Seconds since it lay down; -1 before. */
  lies: number;
}

export class Pile {
  loose: Loose[] = [];
  private readonly v: Float32Array;
  private readonly idle: Float32Array;
  private active = false;

  constructor(readonly heap: Heap, private readonly size: number, private readonly rng: Rng, private readonly coin = 6) {
    this.v = new Float32Array(heap.n * 2);
    this.idle = new Float32Array(heap.n);
  }

  /** Everything within r gets this speed, and a push outwards; what lies deep hardly moves. */
  push(x: number, y: number, r: number, vx: number, vy: number, out = 0): void {
    const { rest, off, n } = this.heap;
    for (let i = 0; i < n; i++) {
      const o = i * EACH;
      const [dx, dy] = [rest[o] + off[o] - x, (rest[o + 1] + off[o + 1] - y) * 1.3];
      const d2 = (dx * dx + dy * dy) / (r * r);
      if (d2 >= 1) continue;
      const k = (1 - d2) * (0.06 + 0.94 * rest[o + 3]) * (0.7 + 0.6 * this.heap.turn[o + 2]);
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      this.v[i * 2] += (vx + (dx / d) * out) * k;
      this.v[i * 2 + 1] += (vy + (dy / d) * out * 0.7) * k;
      this.idle[i] = -0.7 * this.heap.turn[o + 2];
      this.active = true;
    }
  }

  throw(n: number, x: number, y: number, wide: number, vx: number, vy: number, spread: number, fall = 90): void {
    const { rng, size } = this;
    for (let i = 0; i < n; i++) {
      const at = y + between(rng, -0.35, 0.35) * wide;
      this.loose.push({
        x: x + between(rng, -0.5, 0.5) * wide, y: at, vx: vx + between(rng, -1, 1) * spread, vy: vy * between(rng, 0.45, 1.1), r: this.coin * (rng() < 0.05 ? between(rng, 2.2, 3.4) : between(rng, 0.95, 1.5)), floor: at + between(rng, 4, fall) * size,
        axis: rng() * Math.PI * 2, angle: rng() * 6, spin: between(rng, 7, 19), seed: rng(), age: -rng() * 0.06, lies: -1,
      });
    }
    if (this.loose.length > MOST_LOOSE) this.loose.splice(0, this.loose.length - MOST_LOOSE);
  }

  /** True while a coin moves. */
  step(dt: number): boolean {
    const { off, n } = this.heap;
    const most = 104 * this.size;
    if (this.active) {
      let any = false;
      const slow = Math.exp(-dt * 5.2);
      for (let i = 0; i < n; i++) {
        const o = i * EACH;
        const [vx, vy] = [this.v[i * 2], this.v[i * 2 + 1]];
        if (vx === 0 && vy === 0 && off[o] === 0 && off[o + 1] === 0) continue;
        any = true;
        const speed = Math.hypot(vx, vy);
        const k = speed > 900 ? 900 / speed : 1;
        let [x, y] = [off[o] + vx * k * dt, off[o + 1] + vy * k * dt];
        const far = Math.hypot(x, y);
        if (far > most) [x, y] = [(x / far) * most, (y / far) * most];
        this.v[i * 2] = speed < 3 ? 0 : vx * k * slow;
        this.v[i * 2 + 1] = speed < 3 ? 0 : vy * k * slow;
        this.idle[i] += dt;
        // It lies steep there: after a moment it slides back into the hollow.
        const back = Math.exp(-dt * 2.6 * smoothstep(0.35, 1.1, this.idle[i]));
        const [nx, ny] = [x * back, y * back];
        off[o + 2] += Math.hypot(nx - off[o], ny - off[o + 1]) * 0.09;
        [off[o], off[o + 1]] = Math.hypot(nx, ny) < 0.35 && speed < 3 ? [0, 0] : [nx, ny];
        if (off[o] === 0 && off[o + 1] === 0) {
          // It has rolled to somewhere; let it look as it did.
          off[o + 2] = 0;
        }
      }
      this.active = any;
    }
    for (const c of this.loose) {
      c.age += dt;
      if (c.lies >= 0) {
        c.lies += dt;
        continue;
      }
      c.vy += 1500 * this.size * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.angle += c.spin * dt;
      if (c.vy > 0 && c.y > c.floor) {
        if (c.vy > 260 * this.size) {
          c.vy *= -0.34;
          c.vx *= 0.6;
          c.spin *= 0.7;
          c.floor += between(this.rng, 2, 16) * this.size;
        } else c.lies = 0;
      }
    }
    this.loose = this.loose.filter((c) => c.lies < 0.45 && c.age < 4);
    return this.active || this.loose.length > 0;
  }
}

/** The way a tumbling coin looks: x, y of its normal. */
export function faceOf(c: Loose): [number, number] {
  const a = c.lies < 0 ? c.angle : 0.5;
  const s = Math.sin(a) * 0.96;
  return [clamp(Math.cos(c.axis) * s, -0.97, 0.97), clamp(Math.sin(c.axis) * s, -0.97, 0.97)];
}
