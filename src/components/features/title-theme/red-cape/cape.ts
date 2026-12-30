/** A long heavy cape in the wind (pure): two edges on springs, waves that run through the cloth, folds that the wind carries to its end. Css px and seconds. */
import { clamp } from "../kit/geometry";

export type Spot = readonly [x: number, y: number];
/** Knots of each edge, from the shoulders (0) to the free end. */
export const KNOTS = 8;
/** The grid of the waves: along and across. */
export const ALONG = 56;
export const ACROSS = 30;
const H = 1 / 150;

/** The two edges of the cape, KNOTS places each. */
export interface Pose {
  top: readonly Spot[];
  low: readonly Spot[];
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const blend = (a: readonly Spot[], b: readonly Spot[], much: number) => a.map(([x, y], i): Spot => [x + (b[i][0] - x) * much, y + (b[i][1] - y) * much]);
/** `much` of `b`, the rest of it `a`. */
export const between = (a: Pose, b: Pose, much: number): Pose => ({ top: blend(a.top, b.top, much), low: blend(a.low, b.low, much) });

/** Catmull-Rom through the knots, as the shader does it. */
export function along(line: ArrayLike<number>, u: number): Spot {
  const t = clamp(u, 0, 1) * (KNOTS - 1);
  const i = Math.min(KNOTS - 2, Math.floor(t));
  const f = t - i;
  const w = [((2 - f) * f - 1) * f, (3 * f - 5) * f * f + 2, ((4 - 3 * f) * f + 1) * f, (f - 1) * f * f];
  const at = (c: 0 | 1) => w.reduce((sum, k, n) => sum + 0.5 * k * line[clamp(i - 1 + n, 0, KNOTS - 1) * 2 + c], 0);
  return [at(0), at(1)];
}

export class Cape {
  /** x, y of every knot. */
  readonly top = new Float32Array(KNOTS * 2);
  readonly low = new Float32Array(KNOTS * 2);
  private readonly speeds = [new Float32Array(KNOTS * 2), new Float32Array(KNOTS * 2)] as const;
  readonly wave = new Float32Array(ALONG * ACROSS);
  private readonly pace = new Float32Array(ALONG * ACROSS);
  /** How far the wind has carried the folds, and how fast it does, cape lengths a second. */
  flow = 0;
  wind = 0;
  /** What the wind goes back to by itself. */
  blowing = 0;
  /** 0 = loose folds .. 1 = pulled tight. */
  tight = 0;
  private aim: Pose;
  moving = false;

  /** `slack`: the hem's free part rises at most so many px above where it wants to be (a face may be behind it). */
  constructor(readonly rest: Pose, private readonly size: number, private readonly slack = Infinity) {
    this.aim = rest;
    this.put();
  }

  /** Lays it down where it belongs. */
  private put() {
    for (let i = 0; i < KNOTS; i++) {
      this.top.set(this.rest.top[i], i * 2);
      this.low.set(this.rest.low[i], i * 2);
    }
    this.speeds.forEach((s) => s.fill(0));
    this.wave.fill(0);
    this.pace.fill(0);
    this.wind = this.tight = 0;
  }

  /** Where the edges want to be now: `much` of `pose`, the rest of it at home. */
  pull(pose: Pose | null, much = 1) {
    this.aim = pose ? between(this.rest, pose, much) : this.rest;
    this.moving = true;
  }

  /** Pushes the edges near a place. */
  shove(x: number, y: number, wide: number, dx: number, dy: number) {
    [this.top, this.low].forEach((line, e) => {
      for (let i = 2; i < KNOTS; i++) {
        const d2 = (line[i * 2] - x) ** 2 + (line[i * 2 + 1] - y) ** 2;
        const k = Math.exp(-d2 / (wide * wide)) * smooth(Math.min(1, (i - 1) / 4));
        const s = this.speeds[e];
        s[i * 2] = clamp(s[i * 2] + dx * k, -1500, 1500);
        s[i * 2 + 1] = clamp(s[i * 2 + 1] + dy * k, -1500, 1500);
      }
    });
    this.moving = true;
  }

  /** A blow into the cloth at (u, v); `wide` and `much` in px and px/s, towards us when more than 0. */
  blow(u: number, v: number, wide: number, much: number) {
    for (let i = 1; i < ALONG; i++) for (let j = 0; j < ACROSS; j++) {
      const [x, y] = [(i / (ALONG - 1) - u) * this.size, (j / (ACROSS - 1) - v) * this.size * 0.52];
      const k = Math.exp(-(x * x + y * y) / (wide * wide));
      if (k < 0.004) continue;
      const n = j * ALONG + i;
      this.pace[n] = clamp(this.pace[n] + much * k, -2400, 2400);
    }
    this.moving = true;
  }

  /** The place of the cloth that is seen there, and how far away from it that is, px. */
  under(x: number, y: number): { u: number; v: number; off: number } {
    let best = { u: 0.5, v: 0.5, off: 1e9 };
    for (let i = 0; i <= 28; i++) {
      const u = i / 28;
      const [a, b] = [along(this.top, u), along(this.low, u)];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const v = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      const off = Math.hypot(a[0] + dx * v - x, a[1] + dy * v - y);
      if (off < best.off) best = { u, v, off };
    }
    return best;
  }

  private once(): number {
    const { wave: w, pace: s } = this;
    const c = 1500;
    let most = 0;
    for (let j = 0; j < ACROSS; j++) for (let i = 1; i < ALONG; i++) {
      const n = j * ALONG + i;
      const [l, r] = [w[n - 1], w[i < ALONG - 1 ? n + 1 : n]];
      const [a, b] = [w[j ? n - ALONG : n], w[j < ACROSS - 1 ? n + ALONG : n]];
      s[n] += ((l + r - 2 * w[n]) * c * 1.5 + (a + b - 2 * w[n]) * c - w[n] * 16 - s[n] * 2.3) * H;
    }
    // The wind takes every wave along to the free end.
    const drift = (16 + 34 * Math.min(1.4, this.wind)) * H;
    for (let j = 0; j < ACROSS; j++) for (let i = ALONG - 1; i > 0; i--) {
      const n = j * ALONG + i;
      w[n] = clamp(w[n] + s[n] * H - drift * (w[n] - w[n - 1]), -120, 120);
      s[n] -= drift * (s[n] - s[n - 1]);
      most = Math.max(most, Math.abs(w[n]) + Math.abs(s[n]) * 0.05);
    }
    return most;
  }

  step(dt: number): boolean {
    let most = 0;
    for (let t = dt; t > 1e-6; t -= H) most = this.once();
    this.wind += (this.blowing - this.wind) * (1 - Math.exp(-dt * (this.blowing > this.wind ? 4.5 : 1.35)));
    this.flow += this.wind * dt;
    let far = 0;
    ([[this.top, this.aim.top], [this.low, this.aim.low]] as const).forEach(([line, aim], e) => {
      const v = this.speeds[e];
      for (let i = 0; i < KNOTS; i++) {
        // Held at the shoulders; the farther out, the later it follows.
        const fast = i < 2 ? 26 : 15 - 1.45 * i;
        for (let c = 0; c < 2; c++) {
          const n = i * 2 + c;
          const off = aim[i][c] - line[n];
          v[n] += (off * fast * fast - v[n] * fast * (i < 2 ? 2 : 0.62)) * dt;
          line[n] += v[n] * dt;
          const roof = Math.min(aim[i][1], this.rest.low[i][1]) - this.slack;
          if (e === 1 && c === 1 && i > 2 && line[n] < roof) {
            line[n] = roof;
            v[n] *= -0.2;
          }
          far = Math.max(far, Math.abs(off) + Math.abs(v[n]) * 0.12);
        }
      }
    });
    this.moving = most > 0.35 || this.wind > 0.012 || this.blowing > 0 || far > 0.6 || this.tight > 0;
    if (!this.moving && this.aim === this.rest) {
      const { flow } = this;
      this.put();
      this.flow = flow;
    }
    return this.moving;
  }
}
