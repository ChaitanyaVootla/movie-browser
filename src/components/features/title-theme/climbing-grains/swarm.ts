/**
 * A crowd that climbs over itself (pure). One may go up only where others already are below, so towers grow, get too
 * steep and come down by themselves. One coarse grid counts them; there is no other contact.
 */
import { clamp, type Point } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";
import { POSES } from "./figures";

/** Numbers of a figure for the graphics card: x, y, angle, size (below 0 = to the left), light 0..1, seed, distance 0..1, pose. */
export const STRIDE = 8;
/** The last of the heap are drawn before the letters. */
export const BEFORE = 0.16;
/** How many may stand in one cell before they push each other away. */
const FULL = 4;
/** Css px per second², at full size: they are big, so they fall slowly. */
const FALLS = 560;

/** They want to be up here: the top at `x`, sinking to nothing at `half` px beside it. */
export interface Tower {
  x: number;
  top: number;
  half: number;
  /** 0..1 how much of it stands. */
  much: number;
}

export interface Ground {
  width: number;
  height: number;
  /** Css px of one at full size. */
  k: number;
  /** A figure is about 18 of these high. */
  unit: number;
  /** Where the heap's own top is at x. */
  base(x: number): number;
  /** Css px of the whole hero. */
  hero: number;
  /** How deep the heap goes down from there. */
  deep: number;
  /** Those before the letters stay below this line. */
  shy: number;
  /** The way of those far behind, from the still's heap to the left. */
  far: readonly Point[];
}

export class Swarm {
  readonly n: number;
  readonly out: Float32Array<ArrayBuffer>;
  readonly towers: Tower[];
  /** 0 = they hold still, 1 = they climb. */
  drive = 0;
  /** How fast they are now, 1 = normal. */
  haste = 1;
  /** Now all go up before the letters too. */
  bold = false;
  private readonly cell: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly count: Uint8Array;
  private readonly base: Float32Array;
  private readonly limit: Float32Array;
  private readonly pull: Float32Array;
  /** How full the columns are, summed up from the left. */
  private readonly full: Float32Array;
  private readonly x: Float32Array;
  private readonly y: Float32Array;
  private readonly vx: Float32Array;
  private readonly vy: Float32Array;
  private readonly pace: Float32Array;
  private readonly deep: Float32Array;
  private readonly free: Float32Array;
  /** Its own place between the top of the heap and its foot. */
  private readonly home: Float32Array;
  private readonly inHeap: number;
  private readonly along: Float32Array;
  /** What it does: 0 runs, 1 climbs, 2 falls, 3 reaches up; and the step of its limbs. */
  private readonly does: Uint8Array;
  private readonly limb: Float32Array;
  /** Two heights for the shader at 256 places from left to right: the crowd, and the ground far behind. */
  readonly ridge = new Float32Array(512);
  private clock = 0;
  falling = 0;

  constructor(private readonly g: Ground, heap: number, far: number, towers: Tower[], private readonly rng: Rng) {
    const n = (this.n = heap + far);
    this.inHeap = heap;
    this.towers = towers;
    this.cell = 5 * g.unit;
    this.cols = Math.ceil(g.width / this.cell) + 2;
    this.rows = Math.ceil(g.height / this.cell) + 3;
    this.count = new Uint8Array(this.cols * this.rows);
    const row = () => new Float32Array(this.cols);
    [this.base, this.limit, this.pull, this.full] = [row(), row(), row(), row()];
    for (let i = 0; i < this.cols; i++) this.base[i] = g.base((i - 0.5) * this.cell);
    const list = () => new Float32Array(n);
    [this.x, this.y, this.vx, this.vy] = [list(), list(), list(), list()];
    [this.pace, this.deep, this.free, this.along, this.home] = [list(), list(), list(), list(), list()];
    this.out = new Float32Array(n * STRIDE);
    this.does = new Uint8Array(n);
    this.limb = list();
    this.farRidge();
    this.plan();
    for (let i = 0; i < n; i++) {
      this.pace[i] = between(rng, 60, 130) * g.k;
      this.limb[i] = rng();
      // Drawn in this order: the ones at the back first.
      this.deep[i] = i < heap ? i / heap : rng();
      this.home[i] = rng() ** 1.15;
      const o = i * STRIDE;
      this.out[o + 3] = between(rng, 0.84, 1.14) * (rng() < 0.5 ? -1 : 1);
      this.out[o + 5] = rng();
      if (i >= heap) {
        this.along[i] = rng();
        continue;
      }
      // Where there is room between the heap and what they want to reach.
      for (let t = 0; t < 30; t++) {
        const x = rng() * g.width;
        const c = this.col(x);
        const room = this.low(c) - this.limit[c];
        if (rng() * 0.75 * g.deep > room) continue;
        this.x[i] = x;
        this.y[i] = this.limit[c] + this.home[i] * room;
        break;
      }
    }
    this.drive = 1;
    this.haste = 2;
    for (let t = 0; t < 70; t++) this.step(1 / 40);
    this.haste = 1;
    this.drive = 0;
    for (let t = 0; t < 26; t++) this.step(1 / 40);
  }

  private col(x: number): number {
    return clamp(Math.floor(x / this.cell) + 1, 1, this.cols - 2);
  }

  /** The foot of the heap in a column. */
  private low(c: number): number {
    return Math.min(this.g.height + 16 * this.g.unit, this.base[c] + this.g.deep);
  }

  /** How high each column may grow now, from the towers of this moment. */
  private plan(): void {
    const { cols, cell, base, limit, towers } = this;
    const k = this.g.unit;
    for (let i = 0; i < cols; i++) {
      const x = (i - 0.5) * cell;
      const own = base[i] - (3 + 5 * Math.sin(x / (21 * k)) * Math.sin(x / (8.5 * k) + 2)) * k;
      let top = own;
      for (const t of towers) {
        const d = Math.abs(x - t.x) / t.half;
        if (t.much <= 0.01 || d >= 1) continue;
        const peak = own + (Math.min(own, t.top) - own) * t.much;
        // Steep near the top, spread out at the foot.
        const slope = 0.45 * (1 - d) ** 2 + 0.55 * (0.5 + 0.5 * Math.cos(Math.PI * d));
        top = Math.min(top, own + (peak - own) * slope + 3 * k * Math.sin(x / (7 * k) + t.x) * slope);
      }
      limit[i] = top;
    }
  }

  /** They go where there is room: out of crowded columns into those that want to grow. */
  private spread(): void {
    const { cols, rows, count, full, pull, limit, cell } = this;
    let sum = 0;
    for (let c = 0; c < cols; c++) {
      let n = 0;
      for (let r = 0; r < rows; r++) n += count[r * cols + c];
      full[c] = sum += n / Math.max(3, (this.low(c) - limit[c]) / cell);
    }
    const mean = sum / cols;
    const wide = Math.round((60 * this.g.unit) / cell);
    for (let c = 0; c < cols; c++) {
      const [a, b] = [Math.max(0, c - wide), Math.min(cols - 1, c + wide)];
      const left = (full[c] - full[a]) / Math.max(1, c - a);
      const right = (full[b] - full[c]) / Math.max(1, b - c);
      pull[c] = c - a < 3 || b - c < 3 ? 0 : clamp(((left - right) / mean) * 1.6, -1.6, 1.6);
    }
  }

  /** True while something moves. */
  step(dt: number): boolean {
    const { x, y, vx, vy, count, cols, rows, cell, base, limit, pull, pace, free, home, out, rng, g, does, limb } = this;
    const u = g.unit;
    this.clock += dt;
    this.plan();
    count.fill(0);
    const heap = this.inHeap;
    for (let i = 0; i < heap; i++) {
      const c = clamp(Math.floor(y[i] / cell) + 1, 0, rows - 1) * cols + this.col(x[i]);
      if (count[c] < 250) count[c]++;
    }
    this.spread();
    this.falling = 0;
    const ease = 1 - Math.exp(-dt * 10);
    const before = heap * (1 - BEFORE);
    for (let i = 0; i < heap; i++) {
      const cx = this.col(x[i]);
      const cy = clamp(Math.floor(y[i] / cell) + 1, 1, rows - 2);
      const c = cy * cols + cx;
      const ground = base[cx] + 6 * u;
      const below = count[c + cols] + count[c + cols - 1] + count[c + cols + 1];
      const o = i * STRIDE;
      if (free[i] > 0) {
        // In the air.
        this.falling++;
        free[i] -= dt;
        vy[i] += FALLS * g.k * dt;
        const floor = base[cx] + home[i] * Math.max(12 * u, Math.min(g.deep, this.low(cx) - base[cx]));
        if (y[i] >= floor || (free[i] <= 0 && below < 3)) free[i] = y[i] >= floor ? 0 : 0.05;
        if (free[i] <= 0) {
          vx[i] *= 0.2;
          vy[i] = 0;
        }
        out[o + 2] += (vx[i] * 0.016 + Math.sign(out[o + 3]) * 0.8) * dt;
        does[i] = 2;
      } else {
        const v = pace[i] * this.drive * this.haste;
        const held = y[i] > ground || below >= 2;
        if (!held && this.drive > 0.02) free[i] = 0.05;
        const over = count[c] - FULL;
        // Those on top run on, away from the still's heap and to the title.
        const lead = (1 - home[i]) ** 3;
        let ax = pull[cx] - 0.75 * lead * (out[o + 5] < 0.86 ? 1 : -0.6) + 0.3 * Math.sin(this.clock * 1.3 + out[o + 5] * 40) * (0.3 + 0.7 * (1 - home[i]));
        const top = i > before && !this.bold ? Math.max(limit[cx], g.shy + out[o + 5] * 8 * u) : limit[cx];
        // A few stand on the shoulders of the others.
        const proud = out[o + 5] < 0.1 && (i <= before || this.bold) ? 7 * u * (1 - home[i]) ** 2 : 0;
        const goal = top - proud + home[i] * (this.bold && i > before ? 0.42 : 1) * (this.low(cx) - top);
        // Those near the top scramble, those far below only shift.
        const stirred = 0.25 + 0.75 * (1 - home[i]) ** 2;
        let ay = clamp((goal - y[i]) / (12 * u), -1, 0.6) + 0.5 * stirred * Math.sin(this.clock * 1.9 + out[o + 5] * 50);
        if (over > 0) {
          ax += (count[c - 1] - count[c + 1]) * 0.3;
          ay += (count[c - cols] - count[c + cols]) * 0.22;
        }
        vx[i] += (ax * v - vx[i]) * ease;
        vy[i] += (ay * v - vy[i]) * ease;
        // At the top some lose their hold.
        if (y[i] < limit[cx] + 2 * u && base[cx] - limit[cx] > 40 * g.k && rng() < dt * 0.3 * this.drive * this.haste) {
          free[i] = between(rng, 0.5, 1);
          vx[i] = between(rng, -80, 80) * g.k;
          vy[i] = between(rng, -130, -30) * g.k;
        }
        const speed = Math.hypot(vx[i], vy[i]);
        limb[i] = (limb[i] + Math.min(speed, 150 * g.k) * dt * (0.0165 / g.k)) % 1;
        // On the flat they run, where it is steep and inside the heap they climb; some on top only reach up.
        const lies = (limit[Math.min(cols - 1, cx + 2)] - limit[Math.max(0, cx - 2)]) / (4 * cell);
        const steep = Math.abs(lies) > 0.75 || y[i] > limit[cx] + 9 * u;
        const wish = steep ? 1 : out[o + 5] * 7.7 % 1 < 0.2 ? 3 : 0;
        if (does[i] === 2 || (does[i] !== wish && rng() < dt * 3)) does[i] = wish;
        if (does[i] !== 1 && Math.abs(vx[i]) > 14 * g.k && vx[i] * out[o + 3] < 0) out[o + 3] *= -1;
        // Runners lie into the slope, climbers go with it.
        const lean = does[i] === 1 ? clamp(lies, -1.2, 1.2) * 0.55 + (((out[o + 5] * 5.3) % 1) - 0.5) * (y[i] > limit[cx] + 12 * u ? 3.4 : 1.7) : Math.atan(lies) * 0.7;
        let turn = lean - out[o + 2];
        turn -= Math.PI * 2 * Math.round(turn / (Math.PI * 2));
        out[o + 2] += turn * Math.min(1, dt * 7);
      }
      const [first, many] = [POSES.run, POSES.climb, POSES.fall, POSES.reach][does[i]];
      out[o + 7] = first + 0.5 + Math.floor((does[i] < 2 ? limb[i] : (out[o + 5] * 13.3) % 1) * many * 0.999);
      x[i] += vx[i] * dt;
      y[i] += vy[i] * dt;
      if (x[i] < -14 * u) {
        // Gone at the left edge: another one comes from under the still's heap.
        x[i] = g.width - rng() * 8 * u;
        y[i] = limit[this.col(x[i])] + (6 + 10 * rng()) * u;
      }
      if (x[i] > g.width) x[i] = g.width - rng() * 8 * u;
      if (y[i] > g.height + 14 * u) {
        y[i] = g.height + 12 * u;
        vy[i] = 0;
      }
      out[o] = x[i];
      out[o + 1] = y[i];
      // Only on top is it open to the sky, and most of all where the slope looks to the light at the right.
      const under = Math.max(0, y[i] - limit[cx]) / u;
      const lit = (limit[Math.min(cols - 1, cx + 4)] - limit[Math.max(0, cx - 4)]) / (8 * cell);
      const bright = (0.1 + 0.95 * Math.exp(-under / 17)) * clamp(0.8 + lit * 0.7, 0.4, 1.2);
      out[o + 4] += (clamp(bright, 0.05, 1) - out[o + 4]) * Math.min(1, dt * 12);
    }
    this.runFar(dt);
    for (let i = 0; i < 256; i++) {
      const at = (i / 255) * g.width * this.over / cell + 0.5;
      const c = clamp(Math.floor(at), 0, cols - 2);
      const h = limit[c] + (limit[c + 1] - limit[c]) * clamp(at - c, 0, 1);
      const was = this.ridge[i * 2] || h;
      // The dark between them grows no faster than they climb.
      this.ridge[i * 2] = was + (h - was) * (h < was ? 1 - Math.exp(-dt * 1.3 * this.haste) : 1);
    }
    return this.drive > 0.01 || this.falling > 0;
  }

  /** How much wider the hero is than the crowd: the shader's heights go over all of it. */
  over = 1;

  /** A point on the far way, 0..1. */
  private onFar(at: number): Point {
    const { far } = this.g;
    const s = clamp(at, 0, 0.9999) * (far.length - 1);
    const j = Math.floor(s);
    return { x: far[j].x + (far[j + 1].x - far[j].x) * (s - j), y: far[j].y + (far[j + 1].y - far[j].y) * (s - j) };
  }

  private farRidge(): void {
    if (!this.g.far.length) return;
    this.over = this.g.hero / this.g.width;
    for (let i = 0; i < 256; i++) {
      const x = (i / 255) * this.g.hero;
      let at = 0;
      while (at < 1 && this.onFar(at).x > x) at += 0.004;
      this.ridge[i * 2 + 1] = at > 0 ? this.onFar(at).y : 0;
    }
  }

  /** Those far behind, small in the haze: they run from the still's heap to the left. */
  private runFar(dt: number): void {
    const { along, out, deep, pace, g, limb } = this;
    if (!g.far.length) return;
    for (let i = this.inHeap; i < this.n; i++) {
      const v = (pace[i] / g.k) * 0.00042 * this.drive * this.haste;
      along[i] = (along[i] + v * dt) % 1;
      limb[i] = (limb[i] + v * dt * 34) % 1;
      const p = this.onFar(along[i]);
      const o = i * STRIDE;
      // Three rows, the nearer ones larger and darker.
      const row = i % 3;
      out[o] = p.x + (deep[i] - 0.5) * 9 * g.k;
      out[o + 1] = p.y + (row * 7 - 4 + 3 * Math.sin(p.x / (17 * g.k) + row) + 5 * deep[i]) * g.k;
      out[o + 2] = 0.06;
      // Behind the crowd in front nobody sees them.
      const hid = p.x > 0 && p.x < g.width && out[o + 1] > this.limit[this.col(p.x)] + 4 * g.unit;
      out[o + 3] = hid ? 0 : -(0.22 + 0.06 * row) * (0.75 + 0.5 * deep[i]);
      out[o + 4] = 0.5;
      out[o + 6] = 0.62 - 0.13 * row;
      out[o + 7] = POSES.run[0] + 0.5 + Math.floor(limb[i] * POSES.run[1] * 0.999);
    }
  }

  /** A hand goes through from a to b: what is there is thrown along with it. */
  plough(a: Point, b: Point, r: number, speed: number): number {
    const { x, y, vx, vy, free, rng, g } = this;
    const [ex, ey] = [b.x - a.x, b.y - a.y];
    const long = Math.hypot(ex, ey) || 1;
    const [ux, uy] = [ex / long, ey / long];
    const v = clamp(speed, 220, 900) * 0.45;
    let hit = 0;
    for (let i = 0; i < this.inHeap; i++) {
      const [px, py] = [x[i] - a.x, y[i] - a.y];
      const along = clamp(px * ux + py * uy, 0, long);
      const [qx, qy] = [px - ux * along, py - uy * along];
      const d = Math.hypot(qx, qy);
      if (d > r) continue;
      const much = 1 - (d / r) ** 2;
      hit++;
      free[i] = between(rng, 0.6, 1.2);
      vx[i] = (ux * v * (0.35 + 0.65 * much) + (qx / (d + 1)) * 90 * g.k) * between(rng, 0.6, 1.2);
      vy[i] = (uy * v * 0.6 + (qy / (d + 1)) * 80 * g.k - 130 * g.k) * between(rng, 0.6, 1.2);
    }
    return hit;
  }

  /** A hand passes above them: those on top leap up after it. `share` = how many of them. */
  leap(a: Point, b: Point, share: number): number {
    const { x, y, vx, vy, free, limit, rng, g } = this;
    const [from, to] = [Math.min(a.x, b.x) - 8 * g.k, Math.max(a.x, b.x) + 8 * g.k];
    let hit = 0;
    for (let i = 0; i < this.inHeap; i++) {
      if (x[i] < from || x[i] > to || free[i] > 0) continue;
      const top = limit[this.col(x[i])];
      if (y[i] - top > 14 * g.unit || rng() > share) continue;
      const at = a.y + (b.y - a.y) * clamp((x[i] - a.x) / (b.x - a.x || 1), 0, 1);
      const high = clamp(y[i] - at, 0, 210 * g.k) * between(rng, 0.6, 1.3);
      if (high < 12 * g.k) continue;
      hit++;
      vy[i] = -Math.sqrt(2 * FALLS * g.k * high);
      vx[i] = Math.sign(b.x - a.x) * between(rng, 20, 190) * g.k;
      free[i] = (-2.2 * vy[i]) / (FALLS * g.k);
    }
    return hit;
  }

  /** Everything within r is thrown away from this point. */
  burst(at: Point, r: number, speed: number): number {
    const { x, y, vx, vy, free, rng } = this;
    let hit = 0;
    for (let i = 0; i < this.inHeap; i++) {
      const [dx, dy] = [x[i] - at.x, y[i] - at.y];
      const d = Math.hypot(dx, dy);
      if (d > r) continue;
      hit++;
      const v = speed * (1.05 - d / r) * between(rng, 0.5, 1.2);
      free[i] = between(rng, 0.8, 1.5);
      vx[i] = (dx / (d + 1)) * v;
      vy[i] = (dy / (d + 1)) * v * 0.7 - speed * 0.55 * between(rng, 0.4, 1.1);
    }
    return hit;
  }

  /** The highest near x jump for something above them. */
  jump(x: number, half: number, many: number, high: number): void {
    const { vx, vy, free, limit, rng, g } = this;
    for (let i = 0, n = 0; i < this.inHeap && n < many; i++) {
      if (Math.abs(this.x[i] - x) > half || free[i] > 0 || this.y[i] > limit[this.col(this.x[i])] + 5 * g.unit) continue;
      n++;
      vy[i] = -Math.sqrt(2 * FALLS * g.k * high * between(rng, 0.5, 1.1));
      vx[i] = between(rng, -50, 90) * g.k;
      free[i] = (-2.4 * vy[i]) / (FALLS * g.k);
    }
  }

  /** All that are higher than the heap let go. */
  drop(from = -Infinity, to = Infinity): void {
    for (let i = 0; i < this.inHeap; i++) {
      if (this.x[i] < from || this.x[i] > to || this.y[i] > this.base[this.col(this.x[i])] - 14 * this.g.k) continue;
      this.free[i] = between(this.rng, 0.3, 0.9);
      this.vx[i] = this.vx[i] * 0.35 + between(this.rng, -40, 40) * this.g.k;
      this.vy[i] = between(this.rng, -40, 60) * this.g.k;
    }
  }
}
