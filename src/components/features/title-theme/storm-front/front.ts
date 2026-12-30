/**
 * The line where the two weathers meet (pure): one string from the left edge through the "v" to the right, one from the
 * top down between the two faces. Above the first and left of the second it is night and rain, on the other side hot sun.
 */
import { clamp, type Point, type Rect } from "../kit";

/** Points of the level line and of the upright one; the shader has the same numbers. */
export const LEVEL = 26;
export const UPRIGHT = 16;
/** The strings reach this far past the hero, css px. */
export const PAST = 20;
/** How wide the round corner between the two lines is, css px. */
const CORNER = 70;
const STEP = 1 / 120;

/** A string that hangs on its place, carries waves, and that a hand can push. */
export class Line {
  readonly rest: Float32Array;
  readonly off: Float32Array;
  readonly speed: Float32Array;
  readonly gap: number;
  private owed = 0;

  constructor(readonly count: number, long: number, at: (along: number) => number, private readonly most: number) {
    this.gap = (long + 2 * PAST) / (count - 1);
    this.rest = Float32Array.from({ length: count }, (_, i) => at(this.along(i)));
    this.off = new Float32Array(count);
    this.speed = new Float32Array(count);
  }
  along(i: number): number {
    return i * this.gap - PAST;
  }
  /** Where the line is at this place. */
  at(along: number): number {
    const t = clamp((along + PAST) / this.gap, 0, this.count - 1.001);
    const i = Math.floor(t);
    return (this.rest[i] + this.off[i]) * (i + 1 - t) + (this.rest[i + 1] + this.off[i + 1]) * (t - i);
  }
  /** A round front of radius `r` at the hand presses the line before it; `way` +1 pushes it on (down, right), -1 back. */
  press(along: number, across: number, r: number, way: 1 | -1): void {
    for (let i = 0; i < this.count; i++) {
      const d = Math.abs(this.along(i) - along);
      if (d > r * 2.4) continue;
      const to = across + way * (r - (d * d) / (2.1 * r)) - this.rest[i];
      if ((to - this.off[i]) * way <= 0) continue;
      this.off[i] = clamp(to, -this.most, this.most);
      this.speed[i] = 0;
    }
  }
  /** The hand has the line itself and takes it along. */
  pull(along: number, by: number, wide: number): void {
    for (let i = 0; i < this.count; i++) {
      const k = Math.exp(-(((this.along(i) - along) / wide) ** 2));
      this.off[i] = clamp(this.off[i] + by * k, -this.most, this.most);
      this.speed[i] *= 1 - k;
    }
  }
  /** A knock: speed in css px/s. */
  kick(along: number, speed: number, wide: number): void {
    for (let i = 0; i < this.count; i++) this.speed[i] += speed * Math.exp(-(((this.along(i) - along) / wide) ** 2));
  }
  /** `held`: 0..1, how much of the way home the hand still keeps back. True while it moves. */
  step(dt: number, held: number): boolean {
    this.owed = Math.min(0.1, this.owed + dt);
    const { off, speed, count } = this;
    const carry = (760 / this.gap) ** 2;
    let most = 0;
    for (; this.owed >= STEP; this.owed -= STEP) {
      for (let i = 0; i < count; i++) {
        const [a, b] = [off[Math.max(0, i - 1)], off[Math.min(count - 1, i + 1)]];
        speed[i] += (carry * (a + b - 2 * off[i]) * (1 - 0.8 * held) - 5.2 * (1 - held) * off[i] - (2.7 + 9 * held) * speed[i]) * STEP;
      }
      for (let i = 0; i < count; i++) off[i] = clamp(off[i] + speed[i] * STEP, -this.most, this.most);
    }
    for (let i = 0; i < count; i++) most = Math.max(most, Math.abs(off[i]), Math.abs(speed[i]) * 0.3);
    if (most > 0.4 || held > 0) return true;
    off.fill(0);
    speed.fill(0);
    return false;
  }
  now(): number[] {
    return Array.from(this.rest, (r, i) => r + this.off[i]);
  }
}

/** The middle of the "v" in the logo, and of its four lines (BATMAN, v, SUPERMAN, DAWN OF JUSTICE), shares of it. */
export const V: Point = { x: 0.501, y: 0.378 };
export const LINES = [0.1, 0.378, 0.65, 0.94] as const;
/** The gap between the two faces, shares of the still. */
export const GAP = 0.566;
export const COLUMNS = 9;

export interface Ground {
  width: number;
  height: number;
  phone: boolean;
  ink: Rect;
  still: Rect;
}

export class Front {
  readonly level: Line;
  readonly upright: Line;
  /** Right of this a hand plays with the upright line. */
  readonly parting: number;

  constructor(private readonly g: Ground) {
    const { ink, still } = g;
    const v = ink.top + V.y * ink.height;
    const k = ink.width / 499;
    const end = ink.left + ink.width;
    const most = Math.max(90, Math.min(300, g.height * 0.5));
    this.level = new Line(LEVEL, g.width, (x) => {
      const past = Math.max(0, x - end);
      return v + 7 * k * Math.sin((x - ink.left) / (74 * k)) * (past > 0 ? 0.5 : 1) + Math.min(40 * k, past * 0.12);
    }, most);
    this.upright = new Line(UPRIGHT, g.height, (y) => {
      const share = (y - still.top) / still.height;
      const x = still.left + still.width * (GAP + 0.022 * clamp(0.35 - share, -0.2, 0.4) + 0.006 * Math.sin(share * 17));
      // On a phone the picture is above the title: there the line swings out to the right, round the first name.
      return g.phone ? x + (g.width * 1.2 - x) * smooth(still.top + still.height * 0.62, ink.top - 4, y) : x;
    }, most);
    this.parting = g.phone ? Infinity : still.left + still.width * 0.36;
  }
  /** Is this place played by the upright line? */
  isUpright(p: Point): boolean {
    return this.g.phone ? p.y < this.g.ink.top - 12 : p.x > this.parting;
  }
  /** Css px into the hot side, negative in the cold. */
  side(x: number, y: number): number {
    const [a, b] = [y - this.level.at(x), x - this.upright.at(y)];
    const h = Math.max(CORNER - Math.abs(a - b), 0) / CORNER;
    return Math.max(a, b) + (h * h * CORNER) / 4;
  }
}

const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** How hot each letter is, 0..1: columns of the title by its four lines. Hot at once, cold slowly. */
export class Heat {
  readonly t = new Float32Array(COLUMNS * 4);
  constructor(private readonly front: Front, private readonly ink: Rect) {
    for (let i = 0; i < this.t.length; i++) this.t[i] = this.wants(i);
  }
  place(i: number): Point {
    return { x: this.ink.left + ((i >> 2) / (COLUMNS - 1)) * this.ink.width, y: this.ink.top + LINES[i & 3] * this.ink.height };
  }
  private wants(i: number): number {
    const p = this.place(i);
    return smooth(-16, 22, this.front.side(p.x, p.y));
  }
  /** Calls `hiss` where rain falls on hot metal, with how hot it is. True while something changes. */
  step(dt: number, hiss: (p: Point, hot: number) => void): boolean {
    let moves = false;
    for (let i = 0; i < this.t.length; i++) {
      const [to, was] = [this.wants(i), this.t[i]];
      if (Math.abs(to - was) < 0.004) {
        this.t[i] = to;
        continue;
      }
      moves = true;
      this.t[i] = was + (to - was) * (1 - Math.exp(-dt * (to > was ? 5 : 1.15)));
      if (to < was - 0.25) hiss(this.place(i), was - to);
    }
    return moves;
  }
}
