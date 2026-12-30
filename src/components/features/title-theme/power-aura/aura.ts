/** The fire round the title and the stones that float in it (pure). The fire is drawn anew twelve times a second, as by hand: slim tongues that lick up in an S and tear off. */
import { clamp, type Point, type Rect } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";

/** Dark ones behind; then those on top of the title, up its two sides, and round its foot. */
export const BACK = 14;
const TOP = 24;
const SIDE = 16;
export const TONGUES = BACK + TOP + SIDE + 6;
export const STONES = 14;
/** Strength of the fire when nobody charges it. */
export const REST = 0.5;
/** Seconds one drawing stays. */
const DRAWING = 1 / 12;

interface Tongue {
  foot: Point;
  lean: number;
  long: number;
  wide: number;
  /** How far it swings, of its length, and where in the swing it is. */
  swing: number;
  phase: number;
  /** 0 born .. 1 gone. */
  life: number;
  pace: number;
  /** Keeps lengths apart where something holds them down. */
  own: number;
}

/** Where a stone lies at rest and where it hangs when he is at full strength, css px. */
export interface Place {
  x: number;
  low: number;
  high: number;
  size: number;
}

export interface Stone extends Place {
  y: number;
  vx: number;
  vy: number;
  seed: number;
  turn: number;
  spin: number;
  home: number;
  /** On the ground now. */
  lies: boolean;
}

/** One side of the outline, from under the title to its top, points at equal steps along it. */
export function outline(ink: Rect, toLetters: (x: number, y: number) => number, gap: number, side: number, n = 48): Point[] {
  const c = { x: ink.left + ink.width / 2, y: ink.top + ink.height / 2 };
  const far = Math.hypot(ink.width, ink.height);
  const raw: Point[] = [];
  for (let i = 0; i <= n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI;
    // An ellipse's angle, so that a wide title gets its points along its length.
    const [dx, dy] = [Math.sin(a) * ink.width * 0.5 * side, Math.cos(a) * ink.height * 0.5];
    const long = Math.hypot(dx, dy) || 1;
    let t = far;
    for (let k = 0; k < 26 && t > 0; k++) t -= Math.max(0, toLetters(c.x + (dx / long) * t, c.y + (dy / long) * t) - gap) * 0.9;
    raw.push({ x: c.x + (dx / long) * t, y: c.y + (dy / long) * t });
  }
  // Letters are ragged; a flame's root is not.
  for (let k = 0; k < 6; k++) for (let i = 1; i < raw.length - 1; i++) raw[i] = { x: (raw[i - 1].x + raw[i].x * 2 + raw[i + 1].x) / 4, y: (raw[i - 1].y + raw[i].y * 2 + raw[i + 1].y) / 4 };
  const way = [0];
  for (let i = 1; i < raw.length; i++) way.push(way[i - 1] + Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y));
  const out: Point[] = [];
  for (let i = 0, j = 0; i <= n; i++) {
    const want = (way[way.length - 1] * i) / n;
    while (j < way.length - 2 && way[j + 1] < want) j++;
    const f = clamp((want - way[j]) / Math.max(1e-4, way[j + 1] - way[j]), 0, 1);
    out.push({ x: raw[j].x + (raw[j + 1].x - raw[j].x) * f, y: raw[j].y + (raw[j + 1].y - raw[j].y) * f });
  }
  return out;
}

const along = (line: readonly Point[], t: number): Point => {
  const f = clamp(t, 0, 1) * (line.length - 1);
  const i = Math.min(line.length - 2, Math.floor(f));
  return { x: line[i].x + (line[i + 1].x - line[i].x) * (f - i), y: line[i].y + (line[i + 1].y - line[i].y) * (f - i) };
};

const ease = (t: number) => t * t * (3 - 2 * t);

export class Aura {
  power = REST;
  toPower = REST;
  /** 0 blue fire, 1 the calm silver one. */
  form = 0;
  toForm = 0;
  /** 1 a ring of wind has just gone through it: everything leans away from the title. */
  gust = 0;
  /** Leans with a hand that went through it, -1 .. 1. */
  sway = 0;
  /** Seconds the fire has burned: stands still at rest. */
  flow = 0;
  /** What was drawn last. */
  drawn: { at: number[]; how: number[]; flow: number } = { at: [], how: [], flow: 0 };
  readonly tongues: Tongue[] = [];
  readonly stones: Stone[] = [];
  /** A stone has come down. */
  landed: ((s: Stone, speed: number) => void) | null = null;
  /** A new drawing was made. */
  redrawn: (() => void) | null = null;
  private live = 0;
  private tick = 0;
  private readonly middle: Point;

  /** `roof(x, wild)`: how high (css px) a tongue may reach there; wild 0 at rest .. 1 when he pulls. */
  constructor(private readonly ink: Rect, private readonly sides: readonly [Point[], Point[]], private readonly ground: number, places: readonly Place[], private readonly unit: number, private readonly rng: Rng, private readonly roof: (x: number, wild: number) => number = () => -1e4) {
    this.middle = { x: ink.left + ink.width / 2, y: ink.top + ink.height / 2 };
    for (let i = 0; i < TONGUES; i++) {
      const t = this.born(i);
      t.life = 0.12 + ((i * 0.618) % 1) * 0.74;
      this.tongues.push(t);
    }
    for (let i = 0; i < STONES; i++) {
      const p = places[i % places.length];
      this.stones.push({ ...p, y: p.low, vx: 0, vy: 0, home: p.x, seed: rng(), turn: rng() * 6.3, spin: between(rng, -0.6, 0.6), lies: false });
    }
    this.draw();
  }

  /** Burn for so long, s. */
  wake(seconds: number): void {
    this.live = Math.max(this.live, seconds);
  }

  private born(i: number): Tongue {
    const { rng, unit, ink } = this;
    const side = i % 2 ? 1 : -1;
    const line = this.sides[side < 0 ? 0 : 1];
    /** The k-th of n places between two points of the outline: spread, never on a heap. */
    const spot = (k: number, n: number, from: number, to: number) => along(line, from + ((to - from) * (Math.floor(k / 2) + between(rng, 0.1, 0.9))) / (n / 2));
    /** A fire is highest over its middle. */
    const hill = (p: Point) => 1.3 - 0.6 * Math.min(1, Math.abs(p.x - this.middle.x) / (ink.width * 0.5));
    const same = { phase: rng() * 6.3, life: 0, pace: between(rng, 0.75, 1.3), own: rng(), swing: between(rng, 0.07, 0.125) * (rng() < 0.5 ? -1 : 1) };
    if (i < BACK) {
      const foot = spot(i, BACK, 0.44, 1);
      const long = between(rng, 0.8, 1.6);
      return { ...same, foot: { x: foot.x, y: Math.max(foot.y, ink.top + ink.height * 0.3) }, lean: (foot.x - this.middle.x) / ink.width * 0.4 + between(rng, -0.1, 0.1), long: long * hill(foot), wide: 0.1 + long * 0.15 };
    }
    if (i < BACK + TOP) {
      const on = spot(i - BACK, TOP, 0.6, 1);
      const foot = { x: on.x, y: on.y + unit * 0.13 };
      const r = rng();
      const long = r < 0.5 ? between(rng, 0.75, 1.2) : r < 0.8 ? between(rng, 0.4, 0.65) : between(rng, 0.15, 0.3);
      return { ...same, foot, lean: (foot.x - this.middle.x) / ink.width * 0.4 + between(rng, -0.14, 0.14), long: long * hill(foot) + 0.13, wide: 0.05 + long * 0.135 };
    }
    if (i < BACK + TOP + SIDE) {
      const k = i - BACK - TOP;
      const foot = spot(k, SIDE, 0.4, 0.64);
      const long = rng() < 0.6 ? between(rng, 1, 1.6) : between(rng, 0.4, 0.8);
      return { ...same, foot: { x: foot.x - side * unit * 0.03, y: foot.y }, lean: side * between(rng, 0.1, 0.6), long, wide: 0.05 + long * 0.1 };
    }
    const long = between(rng, 0.45, 0.8);
    const on = spot(i - BACK - TOP - SIDE, 6, 0.24, 0.42);
    return { ...same, foot: { x: on.x, y: on.y - unit * 0.07 }, lean: side * between(rng, 0.8, 1.5), long, wide: 0.06 + long * 0.13 };
  }

  /** Something blows past: stones near (x, y) are pushed along. */
  blow(x: number, y: number, vx: number, vy: number, reach: number): void {
    for (const s of this.stones) {
      const near = Math.exp(-(((s.x - x) ** 2 + (s.y - y) ** 2) / (reach * reach)));
      if (near < 0.05) continue;
      s.vx += vx * near;
      s.vy += vy * near;
      s.spin += (vx * near) / 90;
      s.lies = false;
    }
  }

  step(dt: number): boolean {
    this.live = Math.max(0, this.live - dt);
    const pace = ease(Math.min(1, this.live / 1.4));
    this.power += (this.toPower - this.power) * (1 - Math.exp(-dt * (this.toPower > this.power ? 7 : 3)));
    this.form += (this.toForm - this.form) * (1 - Math.exp(-dt * 3.2));
    if (Math.abs(this.form - this.toForm) < 0.003) this.form = this.toForm;
    this.gust *= Math.exp(-dt * 1.9);
    if (this.gust < 0.004) this.gust = 0;
    this.sway *= Math.exp(-dt * 2.4);
    if (Math.abs(this.sway) < 0.004) this.sway = 0;
    const speed = pace * (0.5 + 0.75 * this.power) * (1 - 0.6 * this.form);
    this.flow += dt * speed;
    this.tongues.forEach((t, i) => {
      t.life += dt * speed * t.pace;
      if (t.life >= 1) this.tongues[i] = this.born(i);
    });
    let moving = pace > 0.002 || this.gust > 0 || this.sway !== 0;
    const pull = ease(clamp((this.power - REST - 0.08) / 0.7, 0, 1));
    for (const s of this.stones) {
      const want = s.low + (s.high - s.low) * pull + Math.sin(this.flow * 2.2 + s.seed * 9) * 4;
      if (this.power > 0.2) {
        s.lies = false;
        s.vy += (want - s.y) * 16 * dt * (0.6 + s.seed * 0.7);
        s.vy *= Math.exp(-dt * 3.4);
      } else if (!s.lies) s.vy += 1500 * dt;
      s.vx += (s.home - s.x) * (Math.abs(s.home - s.x) > this.unit ? 26 : 9) * dt;
      s.vx *= Math.exp(-dt * 2.6);
      s.spin *= Math.exp(-dt * 0.5);
      if (s.lies) continue;
      s.x += s.vx * dt * (pace + 0.02);
      s.y += s.vy * dt * (pace + 0.02);
      s.turn += (s.spin + (s.seed - 0.5) * 0.7) * dt * pace;
      const floor = this.ground + (s.seed - 0.2) * this.unit * 0.12;
      if (s.y > floor) {
        s.y = floor;
        if (s.vy > 140) {
          this.landed?.(s, s.vy);
          s.vy *= -0.22;
        } else if (this.power <= 0.2) [s.lies, s.vy, s.spin] = [true, 0, 0];
      }
      if (Math.abs(s.vy) + Math.abs(s.vx) > 6 && pace > 0) moving = true;
    }
    moving ||= Math.abs(this.power - this.toPower) > 0.004 || this.form !== this.toForm;
    this.tick += dt;
    if (moving && this.tick >= DRAWING) {
      this.tick %= DRAWING;
      this.draw();
      this.redrawn?.();
    }
    return moving;
  }

  /** One drawing. Of each tongue: foot x, y and tip minus foot x, y; then half its width, its swing (px), the phase of that, how far it is torn. */
  private draw(): void {
    const at: number[] = [];
    const how: number[] = [];
    const { unit, form, gust } = this;
    const strength = (0.5 + 0.9 * this.power) * (1 - 0.22 * form);
    const wild = clamp((this.power - 0.56) / 0.4, 0, 1);
    for (const [i, t] of this.tongues.entries()) {
      const grown = ease(Math.min(1, t.life / 0.3));
      // The ones behind sink back; those in front tear off and fly on.
      const torn = i < BACK ? 0 : ease(clamp((t.life - 0.6) / 0.3, 0, 1));
      const gone = ease(clamp((t.life - 0.84) / 0.16, 0, 1));
      const sunk = i < BACK ? 1 - 0.75 * ease(clamp((t.life - 0.55) / 0.45, 0, 1)) : 1;
      const away = (t.foot.x - this.middle.x) / (this.ink.width * 0.5);
      const ex = t.lean + away * gust * 2.4 + this.sway * 1.3;
      const e = Math.hypot(ex, 1);
      let long = unit * t.long * strength * (0.3 + 0.7 * grown) * (1 + 0.22 * torn) * sunk * (1 - 0.35 * gust);
      long = Math.min(long, Math.max(unit * 0.12, (t.foot.y - this.roof(t.foot.x + (ex / e) * long * 0.6, wild)) * (0.62 + 0.38 * t.own)));
      const wide = unit * t.wide * (0.9 + 0.2 * this.power) * (0.4 + 0.6 * grown) * (1 - gone) * (1 + 0.5 * form);
      at.push(t.foot.x, t.foot.y, (ex / e) * long, (-1 / e) * long);
      how.push(wide, long * t.swing * (1 - 0.35 * form), t.phase - this.flow * 7.5, torn);
    }
    this.drawn = { at, how, flow: this.flow };
  }
}
