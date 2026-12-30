/** Thick white smoke, drawn: every layer is one cloud of balls with an ink edge, a blue shade and a lit side. */
import { smoothstep } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  after: number;
  life: number;
  layer: number;
  /** The age at which it starts to melt. */
  melts: number;
  swept?: boolean;
}

const LAYERS = 4;
/** Shade, half light, light; the back layers are a little darker. */
const TONES = [
  ["#8f9dbb", "#c3cde0", "#dfe6f1"],
  ["#9dabc8", "#d2dbea", "#eef2f8"],
  ["#a9b7d2", "#dfe6f2", "#f9fbfe"],
  ["#b2bfd8", "#e6ecf5", "#ffffff"],
];

export class Smoke {
  private balls: Ball[] = [];
  private age = 0;

  constructor(private readonly rng: Rng) {}

  get busy(): boolean {
    return this.balls.length > 0;
  }

  /** A puff round (x, y), as wide and high as w and h. */
  puff(x: number, y: number, w: number, h: number, n: number, life: number, after = 0): void {
    const { rng } = this;
    if (!this.busy) this.age = 0;
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + rng() * 0.5;
      const q = Math.sqrt((i + 0.5) / n);
      const [dx, dy] = [Math.cos(a) * q, Math.sin(a) * q];
      const lasts = life * between(rng, 0.72, 1.12);
      this.balls.push({
        x: x + dx * w * 0.2, y: y + dy * h * 0.2, vx: dx * w * 1.55, vy: dy * h * 1.45 - h * 0.12,
        r: h * between(rng, 0.2, 0.34) * (1.12 - q * 0.45), after: this.age + after + rng() * 0.06, life: lasts, melts: lasts * 0.6, layer: i % LAYERS,
      });
    }
  }

  /** Something quick runs through it from the left and is now at `x`: what it meets is thrown up or down and is soon gone. */
  sweep(x: number, mid: number): void {
    for (const b of this.balls) {
      if (b.x > x || b.swept) continue;
      b.swept = true;
      b.vx += between(this.rng, 120, 520);
      b.vy += (b.y < mid ? -1 : 1) * between(this.rng, 180, 520);
      const t = Math.max(0, this.age - b.after);
      b.life = t + between(this.rng, 0.22, 0.42);
      b.melts = t;
    }
  }

  step(dt: number): void {
    this.age += dt;
    for (const b of this.balls) {
      if (this.age < b.after) continue;
      const slow = Math.exp(-dt * 4.6);
      b.vx *= slow;
      b.vy = b.vy * slow - 16 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    this.balls = this.balls.filter((b) => this.age - b.after < b.life);
  }

  /** Balls grow in a blink and then melt from the edge, as drawn smoke does; they never turn to grey glass. */
  draw(c: CanvasRenderingContext2D): void {
    for (let layer = 0; layer < LAYERS; layer++) {
      const of = this.balls.filter((b) => b.layer === layer && this.age >= b.after);
      if (!of.length) continue;
      const pass = (fill: string, k: number, more: number, lift: number) => {
        c.fillStyle = fill;
        c.beginPath();
        for (const b of of) {
          const t = this.age - b.after;
          const r = b.r * (1 - (1 - Math.min(1, t * 4)) ** 3) * (1 + 0.12 * t) * (1 - smoothstep(b.melts, b.life, t));
          const q = r * k + more;
          if (r < 1.2 || q <= 0) continue;
          c.moveTo(b.x - r * lift * 0.6 + q, b.y - r * lift);
          c.arc(b.x - r * lift * 0.6, b.y - r * lift, q, 0, Math.PI * 2);
        }
        c.fill();
      };
      const [shade, half, light] = TONES[layer];
      pass("#39466a", 1, 1.5, 0);
      pass(shade, 1, 0, 0);
      pass(half, 0.88, 0, 0.13);
      pass(light, 0.7, 0, 0.27);
    }
  }
}
