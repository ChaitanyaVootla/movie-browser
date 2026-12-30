/**
 * Wet moss: how it moves. A grid of springs the moss stands on (pushed over, pressed, wet), one spring for the bough, and drops that
 * hang, grow, fall and splash.
 */
import type { PointerSample } from "../kit";
import { clamp, lerp } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";
import { Timeline, type Go } from "../kit/surface/events";
import type { StrokeStep } from "../kit/surface/hand";
import type { Player } from "../corn-rows/run-own";
import { bankTop, growForest, type Forest, type MossScene } from "./layout";

export const CELL = 12;
const [SPRING, DRAG] = [105, 7.5];
const PULL = 1500;
const MOST_DROPS = 340;

/** `run` = a bead on the moss, `bit` = what a splash throws up. */
export interface Drop {
  kind: "fall" | "run" | "bit";
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  /** Where it lands, css px. */
  to: number;
  life: number;
}
export interface Hanging {
  size: number;
  /** What it is at rest. */
  rest: number;
  /** Seconds until it lets go, and how long it swells for that; 0 = it stays. */
  swell: number;
  left: number;
}

export class Grove implements Player {
  readonly forest: Forest;
  readonly cols: number;
  readonly rows: number;
  /** Per cell: pushed to the right, down, pressed, wet. */
  readonly grid: Float32Array<ArrayBuffer>;
  readonly drops: Drop[] = [];
  readonly hanging: Hanging[];
  /** The bough's tip, css px down. */
  bough = 0;
  /** 0 = the usual cloud, 1 = sun. */
  sun = 0;
  /** Its own clock: stands still while nothing moves. */
  air = 0;
  private boughV = 0;
  private readonly v: Float32Array;
  private readonly rest: Float32Array;
  private readonly time = new Timeline();
  private squeezed = 0;

  constructor(private readonly s: MossScene, private readonly rng: Rng) {
    this.forest = growForest(s, rng);
    this.cols = Math.ceil(Math.min(s.width, s.end + 40) / CELL) + 1;
    this.rows = Math.ceil(s.height / CELL) + 1;
    this.grid = new Float32Array(this.cols * this.rows * 4);
    this.v = new Float32Array(this.cols * this.rows * 3);
    this.rest = new Float32Array(this.cols * this.rows * 3);
    this.hanging = this.forest.drips.map(() => {
      const rest = between(rng, 0.5, 0.92);
      return { size: rest, rest, swell: 0, left: 0 };
    });
  }

  /** Pushes the moss round (x, y): `way` over, `down` = pressed, `wet` = the water that comes out. `kick` gives it speed. */
  private push(x: number, y: number, radius: number, way: { x: number; y: number }, down: number, wet: number, kick: number): void {
    const [i0, i1] = [Math.max(0, Math.floor((x - radius) / CELL)), Math.min(this.cols - 1, Math.ceil((x + radius) / CELL))];
    const [j0, j1] = [Math.max(0, Math.floor((y - radius) / CELL)), Math.min(this.rows - 1, Math.ceil((y + radius) / CELL))];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const [dx, dy] = [i * CELL - x, j * CELL - y];
      const d = Math.hypot(dx, dy) / radius;
      if (d >= 1) continue;
      const w = (1 - d * d) ** 1.5;
      const [c, o] = [(j * this.cols + i) * 3, (j * this.cols + i) * 4];
      // Along the hand, and away from it.
      const [tx, ty] = [way.x + (dx / radius) * 0.9 * down, way.y + (dy / radius) * 0.9 * down];
      this.v[c] += tx * kick * w;
      this.v[c + 1] += ty * kick * w;
      this.v[c + 2] += down * kick * w;
      this.rest[c] = clamp(lerp(this.rest[c], tx, w * 0.75), -1.1, 1.1);
      this.rest[c + 1] = clamp(lerp(this.rest[c + 1], ty, w * 0.75), -1.1, 1.1);
      this.rest[c + 2] = clamp(Math.max(this.rest[c + 2], down * w), 0, 1);
      this.grid[o + 3] = clamp(Math.max(this.grid[o + 3], wet * Math.min(1, w * 1.6)), 0, 1);
    }
  }

  private mossy(x: number, y: number): boolean {
    if (x > this.s.end - 10) return false;
    if (y > bankTop(this.s, x)) return true;
    return this.forest.woods.some(({ line }) => line.some((p) => Math.abs(p.x - x) < 9 && Math.abs(p.y - 5 - y) < p.r + 9));
  }

  private add(d: Drop): void {
    if (this.drops.length < MOST_DROPS) this.drops.push(d);
  }

  private lands(x: number): number {
    const top = bankTop(this.s, clamp(x, 0, this.s.end));
    return top + between(this.rng, 4, Math.max(20, (this.s.height - top) * 0.55));
  }

  private splash(x: number, y: number, size: number): void {
    const n = Math.round(4 + size * 6);
    for (let i = 0; i < n; i++) this.add({ kind: "bit", x, y, vx: between(this.rng, -95, 95) * (0.5 + size * 0.5), vy: -between(this.rng, 70, 230) * (0.55 + size * 0.45), size: between(this.rng, 0.2, 0.46) * (0.6 + size * 0.5), to: 1e4, life: between(this.rng, 0.3, 0.62) });
    if (x < this.s.end) this.push(x, y, 20 + 16 * size, { x: 0, y: 0.2 }, 0.4 + 0.4 * size, 0.5, 7);
  }

  /** The bough lets go what hangs in it. */
  private rain(n: number, long: number, from = 0, wait = 0): void {
    const { s, rng } = this;
    const line = this.forest.woods[s.phone ? 0 : 1].line.filter((p) => p.x > 8 && p.x < s.end);
    for (let i = 0; i < n; i++) {
      this.time.after(wait + long * rng() ** 1.25, () => {
        const p = line[Math.floor(lerp(from, 1, rng()) * line.length * 0.9999)];
        if (p) this.add({ kind: "fall", x: p.x + between(rng, -9, 9), y: p.y + p.r + between(rng, 0, 14), vx: between(rng, -14, 14), vy: between(rng, 20, 120), size: between(rng, 0.35, 0.95), to: this.lands(p.x), life: 9 });
      });
    }
    this.hanging.forEach((h, i) => {
      if (this.forest.drips[i].tie > 0.02 && rng() < 0.8) this.time.after(wait + rng() * 0.25, () => this.letGo(i));
    });
  }

  private letGo(i: number): void {
    const [h, d] = [this.hanging[i], this.forest.drips[i]];
    if (h.size < 0.3) return;
    this.add({ kind: "fall", x: d.x, y: d.y + this.bough * d.tie + 5 * h.size, vx: 0, vy: 10, size: Math.min(1.1, h.size), to: this.lands(d.x), life: 9 });
    h.size = 0;
    h.swell = h.left = 0;
  }

  click(go: Go, x: number, y: number): void {
    const { s, rng } = this;
    if (this.mossy(x, y)) {
      this.push(x, y, 62, { x: 0, y: 0 }, 1, 1, 16);
      for (let i = 0; i < 12; i++) this.add({ kind: "bit", x: x + between(rng, -14, 14), y, vx: between(rng, -150, 150), vy: -between(rng, 90, 330), size: between(rng, 0.2, 0.5), to: 1e4, life: between(rng, 0.4, 0.8) });
      this.beads(x, y, 5);
    } else this.push(x, y, 80, { x: 0, y: 0 }, 0.8, 0, 12);
    if (go === 1) {
      this.boughV += 210;
      this.rain(s.phone ? 84 : 210, 2.1, 0, 0.05);
    } else if (go === 2) {
      // The crowns above let go too.
      this.boughV -= 170;
      this.rain(s.phone ? 26 : 46, 1.2, 0, 0.1);
      const w = Math.min(s.end, s.width);
      for (let i = 0; i < (s.phone ? 76 : 170); i++) {
        this.time.after(0.12 + rng() * 1.7, () => {
          const at = rng() * w;
          const hits = at > s.ink.left && at < s.ink.left + s.ink.width && rng() < 0.4;
          this.add({ kind: "fall", x: at, y: s.phone ? s.ink.top - 40 : -14, vx: 0, vy: between(rng, 380, 620), size: between(rng, 0.3, 0.8), to: hits ? s.ink.top + between(rng, 0.42, 0.7) * s.ink.height : this.lands(at), life: 9 });
        });
      }
    } else {
      const ease = (q: number) => q * q * (3 - 2 * q);
      this.boughV += 90;
      this.time.over(1.3, (q) => (this.sun = Math.max(this.sun, ease(q))));
      this.rain(s.phone ? 40 : 70, 3.4, 0, 0.7);
      this.time.over(2.3, (q) => (this.sun = 1 - ease(q)), 4.8);
    }
  }

  private beads(x: number, y: number, n: number): void {
    const { rng } = this;
    for (let i = 0; i < n; i++) this.add({ kind: "run", x: x + between(rng, -20, 20), y: y + between(rng, -4, 12), vx: between(rng, -12, 12), vy: between(rng, 30, 110), size: between(rng, 0.35, 0.75), to: Math.min(this.s.height - 8, y + between(rng, 50, 150)), life: between(rng, 0.9, 1.7) });
  }

  stroke({ from, to, speed }: StrokeStep): void {
    const l = Math.hypot(to.x - from.x, to.y - from.y);
    if (l < 0.5) return;
    const way = { x: (to.x - from.x) / l, y: (to.y - from.y) / l };
    const much = clamp(0.5 + speed / 1600, 0.5, 1);
    const steps = Math.min(12, Math.ceil(l / 16));
    for (let i = 1; i <= steps; i++) this.push(lerp(from.x, to.x, i / steps), lerp(from.y, to.y, i / steps), this.s.phone ? 30 : 40, { x: way.x * much, y: way.y * much }, 0.55 * much, 1, 7);
    const wood = to.y < bankTop(this.s, to.x);
    if (wood) this.boughV += clamp(way.y * 0.8 + 0.25, -1, 1) * Math.min(l, 60) * 0.9;
    this.squeezed += l;
    if (this.squeezed > 26 && this.mossy(to.x, to.y)) {
      this.squeezed = 0;
      this.beads(to.x, to.y, 2);
      for (let i = 0; i < 4; i++) this.add({ kind: "bit", x: to.x, y: to.y + between(this.rng, -12, 8), vx: way.x * between(this.rng, 60, 330) * much, vy: way.y * 120 - between(this.rng, 60, 260), size: between(this.rng, 0.22, 0.55), to: 1e4, life: between(this.rng, 0.4, 0.85) });
    }
  }

  hover(p: PointerSample): boolean {
    const speed = Math.hypot(p.vx, p.vy);
    if (speed < 25 || p.x > this.s.end + 10 || p.y < 0 || p.y > this.s.height) return false;
    const much = Math.min(0.62, speed / 1500);
    this.push(p.x, p.y, 34, { x: (p.vx / speed) * much, y: (p.vy / speed) * much }, 0.35 * much, 0.7 * much, 2.5);
    if (speed > 900 && p.y < bankTop(this.s, p.x)) this.boughV += clamp(p.vy / 900, -1, 1) * 9 + 3;
    return true;
  }

  alone(turn: number): void {
    // The first drop hangs from the title itself.
    const n = this.hanging.length;
    const order = [turn % 2 ? 0 : 1, 3 + ((turn * 2) % (n - 3)), 3 + ((turn * 2 + 4) % (n - 3)), 3 + ((turn * 2 + 7) % (n - 3))];
    [...new Set(order)].forEach((i, k) => {
      this.time.after(k * 0.62, () => {
        const h = this.hanging[i];
        h.swell = h.left = 0.75;
      });
    });
    this.boughV += 24;
  }

  step(dt: number, clock: number): boolean {
    this.time.step(clock);
    this.air += dt;
    const { grid, v, rest, rng, s } = this;
    this.boughV += (-this.bough * 46 - this.boughV * 2.3) * dt;
    this.bough += this.boughV * dt;
    if (Math.abs(this.bough) < 0.12 && Math.abs(this.boughV) < 0.7) this.bough = this.boughV = 0;

    let moves = this.bough !== 0 || this.sun > 0;
    const dry = Math.exp(-dt * 0.55);
    for (let c = 0, o = 0; c < v.length; c += 3, o += 4) {
      const flat = Math.abs(rest[c]) + Math.abs(rest[c + 1]) + rest[c + 2];
      // It stays down for a breath, then comes up like a sponge.
      const ease = flat ? Math.exp(-dt * (0.16 + 1.5 * Math.max(0, 0.85 - flat * 0.7))) : 0;
      let busy = flat > 0;
      for (let k = 0; k < 3; k++) {
        rest[c + k] = Math.abs(rest[c + k]) < 0.012 ? 0 : rest[c + k] * ease;
        v[c + k] += ((rest[c + k] - grid[o + k]) * SPRING - v[c + k] * DRAG) * dt;
        grid[o + k] = clamp(grid[o + k] + v[c + k] * dt, -1.3, 1.3);
        if (Math.abs(v[c + k]) > 0.02 || Math.abs(grid[o + k] - rest[c + k]) > 0.006) busy = true;
      }
      if (!busy && (grid[o] || grid[o + 1] || grid[o + 2])) grid[o] = grid[o + 1] = grid[o + 2] = v[c] = v[c + 1] = v[c + 2] = 0;
      if (grid[o + 3]) grid[o + 3] = grid[o + 3] < 0.02 ? 0 : grid[o + 3] * dry;
      if (busy || grid[o + 3]) moves = true;
    }

    this.hanging.forEach((h, i) => {
      if (h.swell > 0) {
        h.left -= dt;
        h.size += (1.12 - h.size) * Math.min(1, dt * 3.4);
        if (h.left <= 0) this.letGo(i);
        moves = true;
      } else if (h.size < h.rest - 0.004) {
        h.size += (h.rest - h.size + 0.05) * dt * 0.95;
        if (h.size > h.rest - 0.004) h.size = h.rest;
        moves = true;
      }
    });

    const drops = this.drops.splice(0);
    for (const d of drops) {
      d.life -= dt;
      if (d.kind === "run") {
        // From plant to plant: it stops, gathers and goes on.
        const go = 0.35 + 0.65 * Math.max(0, Math.sin(d.life * 11 + d.x));
        d.x += (d.vx + Math.sin(d.life * 7 + d.y * 0.1) * 14) * dt;
        d.y += d.vy * go * dt;
      } else {
        d.vy += PULL * (d.kind === "bit" ? 0.75 : 1) * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
      }
      if (d.kind === "fall" && d.y >= d.to) this.splash(d.x, d.to, d.size);
      else if (d.life > 0 && d.y < Math.min(d.to, s.height + 20)) this.add(d);
      else if (d.kind === "run" && rng() < 0.3) this.push(d.x, d.y, 20, { x: 0, y: 0.1 }, 0.2, 0.6, 2);
    }
    return moves || this.drops.length > 0 || this.time.next() < Infinity;
  }
}
