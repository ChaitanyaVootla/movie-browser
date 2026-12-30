/**
 * What happens in the forest. Ferns are springs; the mist is a field that a hand parts and that closes again; needles fall and
 * spores float. The third click: something very fast goes through the wood, twice. You see only its light and its wind.
 */
import type { PointerSample } from "../kit";
import { clamp, lerp } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";
import { Timeline, type Go } from "../kit/surface/events";
import type { StrokeStep } from "../kit/surface/hand";
import type { Player } from "../corn-rows/run-own";
import { BOUGH, growthOf, type Frond, type WoodScene } from "./layout";

export const HAZE_W = 96;
export const HAZE_H = 48;

export interface Bit {
  /** 0 needle, 1 spore, 2 scrap of leaf. */
  kind: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  turn: number;
  spin: number;
  life: number;
  seed: number;
}

/** A point of the way of the fast thing: x, y on the hero, how far away. */
export type WayPoint = readonly [number, number, number];

const smooth = (k: number) => k * k * (3 - 2 * k);
const STIFF = 34;
const DAMP = 3.4;
const MOST_BITS = 420;

/** Along points that hang together smoothly (Catmull-Rom). */
export function along(way: readonly WayPoint[], t: number): [number, number, number] {
  const n = way.length - 1;
  const q = clamp(t, 0, 1) * n;
  const i = Math.min(n - 1, Math.floor(q));
  const f = q - i;
  const p = [way[Math.max(0, i - 1)], way[i], way[i + 1], way[Math.min(n, i + 2)]];
  return [0, 1, 2].map((c) => 0.5 * (2 * p[1][c] + (p[2][c] - p[0][c]) * f + (2 * p[0][c] - 5 * p[1][c] + 4 * p[2][c] - p[3][c]) * f * f + (3 * p[1][c] - p[0][c] - 3 * p[2][c] + p[3][c]) * f * f * f)) as [number, number, number];
}

export class Wood implements Player {
  readonly fronds: Frond[];
  readonly bits: Bit[] = [];
  /** How far the mist is parted, 0..1, on a coarse grid over the canvas. */
  readonly haze = new Float32Array(HAZE_W * HAZE_H);
  hazeNew = true;
  /** The time of the mist: runs only while air moves. */
  air = 0;
  /** More sun through the trees, 0..1. */
  sun = 0;
  /** How the boughs shake. */
  shake = 0;
  /** The fast thing: its way, where its head and tail are, how bright. */
  pass: { way: readonly WayPoint[]; head: number; tail: number; much: number } | null = null;

  private readonly time = new Timeline();
  private clock = 0;
  private wind = 0;
  private flow = 0;
  private flowTo = 0;
  private hand: { x: number; y: number } | null = null;
  private spare = new Float32Array(HAZE_W * HAZE_H);

  constructor(readonly s: WoodScene, private readonly rng: Rng) {
    this.fronds = growthOf(s);
    const { area, k } = s;
    for (let i = 0; i < (s.phone ? 46 : 92); i++) {
      this.bits.push({ kind: 1, x: area.left + rng() * area.width, y: area.top + (0.12 + 0.8 * rng()) * area.height, vx: 0, vy: 0, size: between(rng, 0.7, 2) * k * (rng() < 0.12 ? 1.9 : 1), turn: 0, spin: 0, life: 1e9, seed: rng() });
    }
  }

  /** Where a hand would touch it. */
  private middle(f: Frond): { x: number; y: number } {
    const a = f.lean + f.curl * 0.3;
    return { x: f.x + (Math.sin(a) * Math.cos(f.yaw) + f.bend * 0.6) * f.long * 0.5, y: f.y - Math.cos(a) * f.long * 0.45 };
  }

  private add(kind: number, x: number, y: number, vx: number, vy: number, size: number, life: number): void {
    if (this.bits.length >= MOST_BITS) return;
    const { rng } = this;
    this.bits.push({ kind, x, y, vx, vy, size, turn: rng() * 6.28, spin: between(rng, -4, 4), life, seed: rng() });
  }

  /** Needles let go up in the trees. */
  private rain(n: number, seconds: number, x0 = 0, x1 = 1): void {
    const { rng, s } = this;
    for (let i = 0; i < n; i++) {
      this.time.after(rng() * seconds, () => this.add(rng() < 0.12 ? 2 : 0, lerp(x0, x1, rng()) * s.area.width, s.area.top - 12 + rng() * rng() * 0.3 * s.area.height, between(rng, -24, 24), between(rng, 20, 90), between(rng, 3.2, 6.4) * s.k, 8));
    }
  }

  /** The mist is pushed away from the way from .. to. */
  part(ax: number, ay: number, bx: number, by: number, r: number, much: number): void {
    const { area } = this.s;
    const [cw, ch] = [area.width / HAZE_W, area.height / HAZE_H];
    const [ex, ey] = [bx - ax, by - ay];
    const long2 = ex * ex + ey * ey || 1;
    const i0 = clamp(Math.floor((Math.min(ax, bx) - r - area.left) / cw), 0, HAZE_W - 1);
    const i1 = clamp(Math.ceil((Math.max(ax, bx) + r - area.left) / cw), 0, HAZE_W - 1);
    const j0 = clamp(Math.floor((Math.min(ay, by) - r - area.top) / ch), 0, HAZE_H - 1);
    const j1 = clamp(Math.ceil((Math.max(ay, by) + r - area.top) / ch), 0, HAZE_H - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const [x, y] = [area.left + (i + 0.5) * cw, area.top + (j + 0.5) * ch];
      const t = clamp(((x - ax) * ex + (y - ay) * ey) / long2, 0, 1);
      const q = 1 - Math.hypot(x - ax - ex * t, y - ay - ey * t) / r;
      if (q > 0) this.haze[j * HAZE_W + i] = Math.max(this.haze[j * HAZE_W + i], much * smooth(Math.min(1, q * 1.7)));
    }
    this.hazeNew = true;
  }

  /** Air pressed outwards from a point. */
  private burst(x: number, y: number, reach: number, much: number): void {
    const { rng, s } = this;
    for (const f of this.fronds) {
      const m = this.middle(f);
      const far = Math.hypot(m.x - x, m.y - y);
      if (far > reach) continue;
      this.time.after(far / 1500, () => {
        f.speed = clamp(f.speed + Math.sign(m.x - x || 1) * much * between(rng, 0.6, 1.1) * (1 - far / (reach * 1.15)), -13, 13);
        f.coil = Math.max(0, f.coil - much * 0.5);
      });
    }
    for (const b of this.bits) {
      const [dx, dy] = [b.x - x, b.y - y];
      const far = Math.hypot(dx, dy) || 1;
      if (far < reach) {
        b.vx += (dx / far) * much * 30 * (1 - far / reach) * s.k;
        b.vy += (dy / far) * much * 24 * (1 - far / reach) * s.k;
      }
    }
  }

  private stir(seconds: number, much: number): void {
    this.time.over(seconds, (q) => (this.flowTo = Math.max(q < 1 ? 0.05 : 0, much * (1 - q) ** 0.6)));
  }

  click(go: Go, x: number, y: number): void {
    const { s } = this;
    const { k } = s;
    const [cx, cy] = [Math.min(x, s.end), y];
    if (go < 3) {
      // A gust that opens the mist in a ring; the second one also lets the sun in.
      const reach = (go === 1 ? 300 : 520) * k;
      this.time.over(0.55, (q) => {
        const r = (56 + (go === 1 ? 110 : 210) * Math.sqrt(q)) * k;
        this.part(cx, cy, cx, cy, r, 1);
      });
      this.burst(cx, cy, reach, go === 1 ? 9 : 13);
      this.rain(go === 1 ? 34 : 96, go === 1 ? 0.8 : 1.6, clamp((cx - 230 * k * go) / s.area.width, 0, 1), clamp((cx + 230 * k * go) / s.area.width, 0, 1));
      this.time.over(1.1, (q) => (this.shake = (go === 1 ? 0.5 : 1) * (1 - q)));
      if (go === 2) this.time.over(3.6, (q) => (this.sun = Math.sin(Math.PI * Math.min(1, q ** 0.7))));
      this.stir(2.6 + go, 1.6);
      return;
    }
    this.rush();
  }

  /** Twice through the wood, in a curve: first from far right out past us at the left, then back and up between the trees. */
  private rush(): void {
    const { s } = this;
    const { width: W, height: H } = s;
    const J = s.phone ? W : s.join;
    const y = (v: number) => (s.phone ? s.ink.top + v * (H - s.ink.top) : v * H);
    const first: WayPoint[] = [[1.02 * J, y(0.66), 11], [0.86 * J, y(0.655), 7], [0.6 * J, y(0.63), 4.2], [0.36 * J, y(0.6), 2.7], [0.12 * J, y(0.55), 1.9], [-0.2 * J, y(0.42), 1.5]];
    const second: WayPoint[] = [[0.1 * J, y(0.67), 10], [0.2 * J, y(0.655), 6.2], [0.4 * J, y(0.62), 3.8], [0.64 * J, y(0.53), 2.8], [0.86 * J, y(0.3), 2.2], [1.04 * J, y(-0.3), 1.9]];
    this.fly(first, 0.25, 0.72, -1);
    this.fly(second, 1.5, 0.78, 1);
    this.rain(210, 3.2);
    this.stir(6.5, 3.2);
    this.time.over(4, (q) => (this.shake = 1.3 * (1 - q) ** 1.4));
  }

  private fly(way: readonly WayPoint[], delay: number, long: number, side: number): void {
    const { s, rng } = this;
    const { k } = s;
    let last = way[0];
    let was = 0;
    this.time.over(long * 1.45, (q) => {
      // It comes nearer, so it seems to get faster.
      const t = Math.min(1.45, q * 1.45);
      const head = Math.min(1, t) ** 1.25;
      const tail = clamp(t - 0.42, 0, 1) ** 1.25;
      this.pass = q < 1 ? { way, head, tail, much: 1 - smooth(clamp((t - 1) / 0.42, 0, 1)) } : null;
      const at = along(way, head);
      if (head < 1) this.part(last[0], last[1], at[0], at[1], (170 / at[2] + 22) * k, 1);
      last = at;
      for (const f of this.fronds) {
        // The wind arrives with it, the nearer the harder.
        const from = was;
        const m = clamp((side < 0 ? 1 - f.x / (s.phone ? s.width : s.join) : f.x / (s.phone ? s.width : s.join)) * 0.62 + 0.36 + 0.06 * f.seed, 0, 1);
        if (from < m && head >= m) {
          f.speed = clamp(f.speed + side * between(rng, 13, 20) * (f.kind === BOUGH ? 0.7 : 1), -21, 21);
          f.coil *= 0.4;
        }
      }
      for (const b of this.bits) {
        const [dx, dy] = [b.x - at[0], b.y - at[1]];
        const reach = (260 / at[2] + 40) * k;
        const near = 1 - Math.hypot(dx, dy) / reach;
        if (near > 0) {
          b.vx += side * near * 120 * k;
          b.vy += (dy > 0 ? 1 : -1) * near * 40 * k;
        }
      }
      was = head;
    }, delay);
  }

  stroke({ from, to, speed }: StrokeStep): void {
    const { s } = this;
    const { k } = s;
    const fast = Math.min(1, speed / 2000);
    this.part(from.x, from.y, to.x, to.y, (44 + 34 * fast) * k, 1);
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    for (const f of this.fronds) {
      const m = this.middle(f);
      const near = Math.max(0, 1 - Math.hypot(m.x - to.x, m.y - to.y) / (f.long * 0.7 + 14 * k));
      f.speed = clamp(f.speed + (Math.sign(dx) * Math.min(1, Math.abs(dx) / 12) + 0.2 * Math.sign(m.x - to.x) * Math.min(1, Math.abs(dy) / 12)) * near * (1.6 + 2.6 * fast), -13, 13);
    }
    for (const b of this.bits) {
      const near = 1 - Math.hypot(b.x - to.x, b.y - to.y) / (92 * k);
      if (near > 0) {
        b.vx += dx * near * 2.4;
        b.vy += dy * near * 2.4 - near * 9;
      }
    }
    if (fast > 0.4 && to.y < 0.45 * s.height) this.rain(1, 0.3, clamp((to.x - 30) / s.area.width, 0, 1), clamp((to.x + 30) / s.area.width, 0, 1));
    this.stirUp(1.2);
  }

  private stirUp(much: number): void {
    this.flow = Math.max(this.flow, much * 0.6);
    this.lively = this.clock + 1.2;
  }
  private lively = 0;

  hover(p: PointerSample): boolean {
    const { s } = this;
    if (p.y < 0 || p.y > s.height || p.x > s.end + 40) {
      this.hand = null;
      return false;
    }
    this.hand = { x: p.x, y: p.y };
    const v = Math.min(1, Math.hypot(p.vx, p.vy) / 900);
    if (v > 0.12) {
      this.part(p.x, p.y, p.x, p.y, (24 + 16 * v) * s.k, 0.35 + 0.45 * v);
      this.lively = this.clock + 0.6;
    }
    return true;
  }

  alone(): void {
    // A breath of air: the mist moves on, the ferns nod, the sun comes and goes.
    this.time.over(6.4, (q) => {
      const e = Math.sin(Math.PI * q);
      this.wind = e;
      this.flowTo = q < 1 ? 1.1 * e : 0;
      this.sun = Math.max(0, 0.85 * Math.sin(Math.PI * clamp(q * 1.5 - 0.2, 0, 1)));
    });
    this.rain(9, 3);
  }

  step(dt: number, clock: number): boolean {
    this.clock = clock;
    this.time.step(clock);
    const { s, rng } = this;
    const { k } = s;
    const busy = this.time.next() < Infinity || clock < this.lively;
    let moving = busy;
    this.flow += (this.flowTo - this.flow) * (1 - Math.exp(-dt * 2.4));
    if (this.flowTo === 0 && this.flow < 0.02) this.flow = 0;
    if (this.flow > 0) moving = true;
    this.air += dt * this.flow;

    for (const f of this.fronds) {
      const own = f.kind === BOUGH ? 0.5 : 1;
      let goal = this.wind * own * (0.10 * Math.sin(this.air * 2.1 - f.x * 0.011 + f.seed * 2) + 0.05 * Math.sin(this.air * 4.7 + f.seed * 40) - 0.05);
      if (this.hand && f.kind !== BOUGH) {
        const m = this.middle(f);
        const near = Math.max(0, 1 - Math.hypot(m.x - f.bend * f.long * 0.3 - this.hand.x, (m.y - this.hand.y) * 0.8) / (f.long * 0.6));
        goal += Math.sign(m.x - f.bend * f.long * 0.3 - this.hand.x || 1) * near * 0.7;
      }
      for (let left = Math.min(dt, 0.1); left > 0; left -= 0.012) {
        const h = Math.min(left, 0.012);
        f.speed += ((goal - f.bend) * STIFF * (0.8 + 0.5 * f.seed) - f.speed * DAMP) * h;
        f.bend = clamp(f.bend + f.speed * h, -1.45, 1.45);
      }
      f.coil += (f.rolled - f.coil) * Math.min(1, dt * 0.3);
      if (Math.abs(f.speed) > 0.012 || Math.abs(goal - f.bend) > 0.005) moving = true;
    }

    if (this.close(dt)) moving = true;

    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i];
      if (b.kind === 1) {
        // Spores hang in the air and go with it.
        const slow = Math.exp(-dt * 1.9);
        b.vx = b.vx * slow + this.flow * 7 * k * Math.sin(this.air * 0.9 + b.seed * 40) * (1 - slow);
        b.vy = b.vy * slow - this.flow * 5 * k * (1 - slow) * (1 + Math.sin(this.air * 1.3 + b.seed * 60));
        const v = Math.hypot(b.vx, b.vy);
        if (v < 0.6 && !this.flow) continue;
        if (v > 0.6) moving = true;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        const { area } = s;
        if (b.x < area.left - 8 || b.x > area.left + area.width + 8 || b.y < area.top - 8 || b.y > s.height + 8) Object.assign(b, { x: area.left + rng() * area.width, y: area.top + between(rng, 0.2, 0.92) * area.height, vx: 0, vy: 0 });
        continue;
      }
      moving = true;
      b.life -= dt;
      const drag = Math.exp(-dt * (b.kind === 0 ? 1.5 : 2.6));
      b.vx = b.vx * drag + Math.sin(clock * 3 + b.seed * 50) * 26 * k * dt * (b.kind === 2 ? 5 : 1.6);
      b.vy = b.vy * drag + (b.kind === 0 ? 330 : 190) * k * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.turn += b.spin * dt;
      if (b.life <= 0 || b.y > s.height + 10) this.bits.splice(i, 1);
    }
    return moving;
  }

  /** The mist flows back in. */
  private close(dt: number): boolean {
    const { haze, spare } = this;
    let most = 0;
    for (let i = 0; i < haze.length; i++) most = Math.max(most, haze[i]);
    if (most < 0.012) {
      if (most > 0) {
        haze.fill(0);
        this.hazeNew = true;
      }
      return false;
    }
    const mixed = Math.min(0.22, dt * 5);
    const fade = Math.exp(-dt * 0.62);
    for (let j = 0; j < HAZE_H; j++) for (let i = 0; i < HAZE_W; i++) {
      const at = (a: number, b: number) => haze[clamp(b, 0, HAZE_H - 1) * HAZE_W + clamp(a, 0, HAZE_W - 1)];
      const c = at(i, j);
      spare[j * HAZE_W + i] = (c + ((at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1)) / 4 - c) * mixed) * fade - dt * 0.03;
    }
    for (let i = 0; i < haze.length; i++) haze[i] = Math.max(0, spare[i]);
    this.hazeNew = true;
    return true;
  }
}
