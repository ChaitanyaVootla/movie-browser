/** The kitchen work (pure): a clove, a blade that goes through it in tiny strokes, slices that fall over in a fan, slide under the hand, go into the pan and melt. Units of the table. */
import { clamp } from "../kit/geometry";
import type { V3 } from "../stapler-jelly/table";

/** How many slices there are at most; the oldest makes room. */
export const SLICES = 12;
/** Length and thickness of a clove, and where the cut stands when a fresh one is started. */
export const LONG = 3.0;
export const THICK = 0.76;
const FRESH = 2.5;
const STUMP = 1.45;
/** The clove points to the right and to us. */
export const AXIS: V3 = [0.848, 0, 0.53];
/** Where the clove's root lies. */
export const ROOT: V3 = [-1.95, 0.56, -1.12];

/** At rest the blade is half way through; between two slices it goes up over the clove. */
const HALF = 0.46;
const OVER = 1.22;
/** A slice lies here (middle and half width) and nowhere else once it rests: between clove and pan, above the letters. */
const FAN = { x: 1.32, z: -0.31, wide: 0.84, deep: 0.36 };
/** A slice on the board is no bigger than this. */
const FLAT = 0.54;

const smooth = (k: number) => k * k * (3 - 2 * k);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** How thick the clove is at this length from its tip. */
export function thickness(x: number): number {
  const t = 1 - clamp(x / LONG, 0, 1);
  if (t < 0.36) return THICK * Math.sqrt(Math.max(0, 1 - ((0.36 - t) / 0.36) ** 2));
  const u = (t - 0.36) / 0.64;
  // Plump for long, then drawn out to a point.
  return THICK * Math.cos(u * 1.5708) ** (0.62 + 1.1 * smooth(clamp((u - 0.35) / 0.65, 0, 1)));
}

/** Up to `half` way the blade goes down through what is left of the slice, then up and into the next: always in tiny strokes. */
export function blade(k: number): { lift: number; saw: number } {
  const strokes = (u: number, n: number) => (Math.floor(u * n) + smooth(u * n - Math.floor(u * n))) / n;
  if (k < 0.5) return { lift: mix(HALF, 0.02, strokes(k / 0.5, 4)), saw: Math.sin((k / 0.5) * 4 * Math.PI) * 0.15 };
  if (k < 0.66) return { lift: mix(0.02, OVER, smooth((k - 0.5) / 0.16)), saw: 0 };
  const u = Math.min(1, (k - 0.66) / 0.34);
  return { lift: mix(OVER, HALF, u >= 1 ? 1 : strokes(u, 4)), saw: Math.sin(u * 4 * Math.PI) * 0.15 };
}

/** How far outside its place a slice lies: up to 1 is inside. */
export const outside = (x: number, z: number): number => Math.hypot((x - FAN.x) / FAN.wide, (z - FAN.z) / FAN.deep);

type Mode = "none" | "lean" | "fall" | "lie" | "pan";
export interface Slice {
  mode: Mode;
  pos: V3;
  /** The way it faces. */
  n: V3;
  spin: number;
  size: number;
  /** 0 raw, 1 melted. */
  cook: number;
  /** 0 to 1 while it appears or makes room. */
  there: number;
  t: number;
  seconds: number;
  from: V3;
  to: V3;
  over: number;
  turns: number;
  late: number;
  /** How it slides under the hand: right, to us, and round. */
  push: [number, number, number];
}

const unit = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

export class Slicing {
  readonly slices: Slice[] = Array.from({ length: SLICES }, () => ({
    mode: "none" as Mode, pos: [0, 0, 0], n: [0, 1, 0], spin: 0, size: 0.5, cook: 0, there: 0, t: 0, seconds: 1, from: [0, 0, 0], to: [0, 0, 0], over: 0, turns: 0, late: 0, push: [0, 0, 0],
  }));
  cut = FRESH;
  /** Lower edge of the blade over the board, and how far it is drawn along itself. */
  lift = HALF;
  saw = 0;
  /** Where along the clove the blade stands. */
  knife = FRESH;
  /** Runs only while something moves: for the bubbles. */
  clock = 0;
  /** Where the clove is on its way in or out (0 = in place), and how far it has rolled. */
  away = 0;
  roll = 0;
  heat = 0;
  /** The pan: 0 parked, 1 where it is needed. */
  pan = 0;
  panTo = 0;
  private next = 0;
  private queue = 0;
  private going = 0;
  private pace = 0.4;
  private flying = 0;
  private laid = 0;
  private rising = false;
  private sawTo = 0;
  private clove: { t: number; out: boolean } | null = null;
  toPan = false;
  /** Called with the place where a slice comes off, lands, or meets the oil. */
  on: (what: "cut" | "land" | "oil", at: V3) => void = () => {};

  constructor(private readonly rng: () => number, private readonly panAt: () => V3) {
    for (let i = 0; i < 5; i++) {
      this.lean();
      this.release(true);
    }
    this.lean();
    this.knife = this.cut;
    this.tilt();
  }

  get busy(): boolean {
    return this.queue > 0 || this.going > 0;
  }
  /** That many slices more; `fly` = so many of them high up and slowly down. */
  slice(n: number, pace: number, fly = 0): void {
    this.queue = Math.min(this.queue + n, 9);
    this.pace = pace;
    this.flying = Math.max(this.flying, fly);
  }
  draw(by: number): void {
    this.sawTo = clamp(this.sawTo + by, -0.5, 0.5);
  }
  /** The hand goes over the board: what lies near it goes along, what lies far a little. */
  slide(at: V3, dx: number, dz: number): void {
    this.slices.forEach((s, i) => {
      if (s.mode !== "lie") return;
      const near = 0.34 + 0.66 * Math.exp(-(((s.pos[0] - at[0]) ** 2 + (s.pos[2] - at[2]) ** 2) / 1.1));
      const own = 4.6 * near * (0.65 + ((i * 0.37) % 0.7));
      const [x, z] = [s.push[0] + dx * own, s.push[1] + dz * own];
      const cap = Math.min(1, 6.5 / (Math.hypot(x, z) || 1));
      s.push = [x * cap, z * cap, clamp(s.push[2] + (dx - dz) * (i % 2 ? 1.6 : -1.3) * near, -5, 5)];
    });
  }
  /** Some of them fly up, turn over and come down where they belong. */
  toss(n: number): void {
    const lying = this.slices.filter((s) => s.mode === "lie");
    for (let i = 0; i < Math.min(n, lying.length); i++) {
      const s = lying[lying.length - 1 - i];
      this.fly(s, 0.8 + i * 0.22, 0.9 + i * 0.25, 0, s.to);
    }
  }
  /** Everything that lies there or is still falling goes into the oil, one after the other. */
  scrape(): void {
    let k = 0;
    for (const s of this.slices) if (s.mode === "lie" || s.mode === "fall") this.intoPan(s, 0.05 * k++);
    this.laid = 0;
  }
  freshClove(): void {
    this.clove ??= { t: 0, out: true };
  }

  private faceAt(x: number): V3 {
    return [ROOT[0] + AXIS[0] * x, 0, ROOT[2] + AXIS[2] * x];
  }
  /** The first five make a fan, the others lie in its middle. */
  private slot(): V3 {
    const k = this.laid++ % (SLICES - 1);
    const [a, r] = k < 5 ? [Math.PI * (1 - (k + 0.3) / 4.6), 1] : [Math.PI * (1 - (k - 4.5) / 6), 0.5];
    const jitter = () => (this.rng() - 0.5) * 0.07;
    return [FAN.x + Math.cos(a) * 0.72 * r + jitter(), 0.012 * (k + 1), -0.06 - Math.sin(a) * 0.53 * r + jitter()];
  }
  /** The next slice: still one with the clove. */
  private lean(): void {
    const s = this.slices[this.next];
    Object.assign(s, { mode: "lean", size: thickness(this.cut), spin: 0, cook: 0, there: 1, t: 0, late: 0, push: [0, 0, 0] });
    this.tilt();
  }
  /** The deeper the blade, the further it leans out. */
  private tilt(): void {
    const s = this.slices[this.next];
    if (s.mode !== "lean") return;
    this.hinge(s, this.faceAt(this.cut + 0.05), 0.02 + 0.38 * (this.rising ? 0 : clamp((OVER - this.lift) / OVER, 0, 1)));
  }
  /** Stands on its edge at that place, tipped over by so much. */
  private hinge(s: Slice, foot: V3, over: number): void {
    const h = s.size * 0.72;
    const [c, n] = [Math.cos(over), Math.sin(over)];
    s.pos = [foot[0] + AXIS[0] * n * h, foot[1] + c * h, foot[2] + AXIS[2] * n * h];
    s.n = [AXIS[0] * c, -n, AXIS[2] * c];
    s.over = over;
  }
  private fly(s: Slice, high: number, seconds: number, over: number, to = this.slot()): void {
    s.from = [...s.pos];
    s.to = to;
    Object.assign(s, { mode: "fall", t: 0, seconds, over: high, turns: 1, late: over, push: [0, 0, 0] });
  }
  private release(atOnce = false): void {
    const s = this.slices[this.next];
    if (this.toPan) this.intoPan(s, 0);
    else if (this.flying > 0) {
      this.flying--;
      this.fly(s, 1.0, 1.5, 1.5708 - s.over);
    } else {
      s.from = this.faceAt(this.cut + 0.05);
      s.to = this.slot();
      Object.assign(s, { mode: "fall", t: 0, seconds: 0.85, turns: 0, late: s.over });
      if (atOnce) {
        s.t = 1;
        this.move(s, 0);
      }
    }
    this.next = (this.next + 1) % SLICES;
    this.cut = Math.max(0.3, this.cut - 0.055);
  }
  private intoPan(s: Slice, late: number): void {
    const p = this.panAt();
    const [a, r] = [this.rng() * 6.283, Math.sqrt(this.rng()) * 0.62];
    s.from = [...s.pos];
    s.to = [p[0] + Math.cos(a) * r, 0.2, p[2] + Math.sin(a) * r];
    Object.assign(s, { mode: "pan", t: -late, seconds: 0.55, over: 0.75, turns: 1, late: 0.7 + this.rng() * 1.1, push: [0, 0, 0] });
  }

  private move(s: Slice, dt: number): void {
    s.t += dt / s.seconds;
    const k = clamp(s.t, 0, 1);
    if (s.turns) {
      const up = s.over * 4 * k * (1 - k);
      s.pos = [mix(s.from[0], s.to[0], k), mix(s.from[1], s.to[1], k * k) + up, mix(s.from[2], s.to[2], k)];
      // It turns in the air like a leaf.
      const a = (1 - k) * (6.2832 * s.turns + (s.mode === "fall" ? s.late : 0));
      const sway = Math.sin(k * 11) * 0.4 * (1 - k) * k;
      s.n = unit([AXIS[0] * Math.sin(a) + sway, -Math.cos(a), AXIS[2] * Math.sin(a) + sway * 0.5]);
      s.spin += dt * 1.8 * (1 - k);
    } else {
      // It stands, falls over ever faster, dips once and slides to its place.
      const down = k < 0.6 ? (k / 0.6) ** 2.1 : 1 - 0.07 * Math.sin(((k - 0.6) / 0.4) * Math.PI);
      const go = smooth(clamp((k - 0.2) / 0.8, 0, 1));
      const h = s.size * 0.72;
      const end: V3 = [s.to[0] - AXIS[0] * h, s.to[1], s.to[2] - AXIS[2] * h];
      this.hinge(s, [mix(s.from[0], end[0], go), mix(0, end[1], go), mix(s.from[2], end[2], go)], mix(s.late, 1.5708, down));
      s.spin += dt * 0.5 * go;
    }
    // It lies lower than it stood, so it is a little smaller.
    s.size += (Math.min(s.size, FLAT) - s.size) * k * k;
    if (k < 1 || s.mode !== "fall") return;
    s.mode = "lie";
    s.pos = [...s.to];
    s.n = unit([(this.rng() - 0.5) * 0.12, -1, (this.rng() - 0.5) * 0.12]);
    if (dt) this.on("land", s.pos);
    else s.spin += (this.rng() - 0.5) * 0.9;
  }
  /** Slides on the wet board and comes back near its own place, so they never end in one heap or on the letters. */
  private glide(s: Slice, dt: number): boolean {
    const home = Math.hypot(s.pos[0] - s.to[0], s.pos[2] - s.to[2]);
    const far = Math.max(outside(s.pos[0], s.pos[2]), home / 0.24);
    if ((far <= 1.02 || home < 0.03) && Math.abs(s.push[0]) + Math.abs(s.push[1]) + Math.abs(s.push[2]) < 0.03) {
      s.push = [0, 0, 0];
      return false;
    }
    const back = far > 1 ? 30 * (1 - 0.97 / far) : 0;
    const calm = Math.exp(-dt * 6.5);
    s.push = [(s.push[0] - (s.pos[0] - s.to[0]) * back * dt) * calm, (s.push[1] - (s.pos[2] - s.to[2]) * back * dt) * calm, s.push[2] * calm];
    s.pos = [s.pos[0] + s.push[0] * dt, s.pos[1], s.pos[2] + s.push[1] * dt];
    s.spin += s.push[2] * dt;
    return true;
  }

  /** One frame. True while anything moves. */
  step(dt: number): boolean {
    let moves = false;
    // The blade.
    if (this.busy && !this.clove && this.cut > 0.34) {
      moves = true;
      const was = this.going;
      this.going += dt / this.pace;
      const k = Math.min(1, this.going);
      const b = blade(k);
      this.lift = b.lift;
      this.saw = this.sawTo + b.saw;
      this.rising = k >= 0.5 && k < 0.66;
      if (was < 0.5 && k >= 0.5) {
        this.queue = Math.max(0, this.queue - 1);
        this.on("cut", this.slices[this.next].pos);
        this.release();
        this.lean();
      }
      if (k === 1) this.going = this.queue > 0 ? 0.001 : 0;
    } else {
      const to = this.clove || this.cut <= 0.34 ? 1.6 : HALF;
      if (this.cut <= 0.34) this.queue = 0;
      this.going = 0;
      this.rising = false;
      const soft = 1 - Math.exp(-dt * 9);
      if (Math.abs(to - this.lift) + Math.abs(this.sawTo - this.saw) > 0.004) moves = true;
      this.lift += (to - this.lift) * soft;
      this.saw += (this.sawTo - this.saw) * soft;
    }
    // It goes to the next place only when it is up.
    if (this.lift > 0.5 || this.knife < this.cut) this.knife += (this.cut - this.knife) * (1 - Math.exp(-dt * 22));
    this.sawTo *= Math.exp(-dt * 1.4);
    // What is left of a clove rolls off, a fresh one rolls in.
    if (this.clove) {
      moves = true;
      const c = this.clove;
      const old = this.away;
      c.t += dt / (c.out ? 0.45 : 0.95);
      const k = Math.min(1, c.t);
      this.away = c.out ? -5.2 * k * k : -5.2 * (1 - k) ** 2;
      this.roll += (this.away - old) / THICK;
      this.slices[this.next].there = c.out || k < 1 ? 0 : 1;
      if (k === 1) {
        if (c.out) {
          this.cut = FRESH;
          this.roll = -5.2 / THICK;
          this.clove = { t: 0, out: false };
        } else {
          this.clove = null;
          this.roll = 0;
          this.lean();
        }
      }
    } else if (this.cut < STUMP && !this.toPan) this.freshClove();
    this.tilt();
    // The oldest makes room before its place is needed.
    const old = this.slices[(this.next + 1) % SLICES];
    if (old.mode === "lie") {
      moves = true;
      old.there -= dt / 0.7;
      if (old.there <= 0) Object.assign(old, { mode: "none", there: 0 });
    }
    for (const s of this.slices) {
      if (s.mode === "fall") {
        this.move(s, dt);
        moves = true;
      } else if (s.mode === "lie") {
        if (this.glide(s, dt)) moves = true;
      } else if (s.mode === "pan") {
        moves = true;
        const was = s.t;
        this.move(s, dt);
        if (was < 1 && s.t >= 1) this.on("oil", s.to);
        if (s.t >= 1) {
          s.spin += dt * 0.5;
          s.n = unit([Math.sin(s.t * 9 + s.late * 7) * 0.12, -1, Math.cos(s.t * 8 + s.late * 5) * 0.12]);
          s.cook = clamp((s.t - 1) * s.seconds / (1.3 + s.late), 0, 1);
          if (s.cook >= 1) Object.assign(s, { mode: "none", there: 0, cook: 0 });
        }
      }
    }
    const heatTo = this.slices.some((s) => s.mode === "pan" && s.t >= 1) ? 1 : 0;
    const [oldHeat, oldPan] = [this.heat, this.pan];
    this.heat += (heatTo - this.heat) * (1 - Math.exp(-dt * 3));
    this.pan += (this.panTo - this.pan) * (1 - Math.exp(-dt * 6));
    if (Math.abs(this.heat - oldHeat) + Math.abs(this.pan - oldPan) > 2e-4) moves = true;
    if (moves) this.clock += dt;
    return moves;
  }
}
