/** The marble (pure): it rolls, falls, knocks against the letters and comes back to its place. Css px and seconds, y down. */
import { clamp, type Point } from "../kit/geometry";

/** Rows of a rotation: world to glass. */
export type Turn = readonly [number, number, number, number, number, number, number, number, number];
const LEVEL: Turn = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** `m` after a small turn of the ball about x, y, z (right, down, to us). */
export function turned(m: Turn, x: number, y: number, z: number): Turn {
  const a = Math.hypot(x, y, z);
  if (a < 1e-9) return m;
  const [u, v, w] = [x / a, y / a, z / a];
  const [s, c] = [Math.sin(-a), Math.cos(a)];
  const t = 1 - c;
  const r = [t * u * u + c, t * u * v - s * w, t * u * w + s * v, t * u * v + s * w, t * v * v + c, t * v * w - s * u, t * u * w - s * v, t * v * w + s * u, t * w * w + c];
  const o = m.map((_, i) => [0, 1, 2].reduce((sum, k) => sum + m[Math.floor(i / 3) * 3 + k] * r[k * 3 + (i % 3)], 0));
  // Rounding must not make it a shear over the minutes.
  const n = (i: number) => Math.hypot(o[i], o[i + 1], o[i + 2]) || 1;
  const [n0, n1, n2] = [n(0), n(3), n(6)];
  return [o[0] / n0, o[1] / n0, o[2] / n0, o[3] / n1, o[4] / n1, o[5] / n1, o[6] / n2, o[7] / n2, o[8] / n2];
}

/** The turn about x, y, z that leads from `m` back to level, as a vector (small when it is nearly there). */
function backTo(m: Turn): readonly [number, number, number] {
  const angle = Math.acos(clamp((m[0] + m[4] + m[8] - 1) / 2, -1, 1));
  const [x, y, z] = [m[7] - m[5], m[2] - m[6], m[3] - m[1]];
  const n = Math.hypot(x, y, z);
  if (n < 1e-6) return angle > 1 ? [0, angle, 0] : [0, 0, 0];
  return [(x / n) * angle, (y / n) * angle, (z / n) * angle];
}

export interface Room {
  home: Point;
  r: number;
  floor: number;
  left: number;
  right: number;
  /** Px to the letters, negative inside. */
  toLetters(x: number, y: number): number;
  /** It has hit something at x, y with this speed. */
  hit?(x: number, y: number, speed: number, letters: boolean): void;
}

const FAST = 1900;

export class Ball {
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  /** Spin, rad/s about right, down, to us. */
  wx = 0;
  wy = 0;
  wz = 0;
  turn: Turn = LEVEL;
  /** A hand has it. */
  held: Point | null = null;
  /** Flying home over everything: seconds left. */
  flight = 0;
  private lost = 0;
  private readonly pull: number;

  constructor(private readonly room: Room) {
    this.x = room.home.x;
    this.y = room.home.y;
    this.pull = 15 * room.r;
  }

  push(vx: number, vy: number): void {
    this.vx = clamp(this.vx + vx, -FAST, FAST);
    this.vy = clamp(this.vy + vy, -FAST, FAST);
    this.flight = this.lost = 0;
  }

  /** Flicked home in an arc, as if somebody played. */
  flick(): void {
    const { home } = this.room;
    const t = 0.75 + Math.abs(home.x - this.x) / 1600;
    this.flight = t;
    this.vx = (home.x - this.x) / t;
    this.vy = (home.y - this.y) / t - 0.5 * this.pull * t;
    this.lost = 0;
  }

  /** True while it moves. */
  step(dt: number): boolean {
    const { room, held } = this;
    const { r, home } = room;
    let touches = false;
    for (let left = dt; left > 1e-5; left -= 1 / 240) {
      const t = Math.min(left, 1 / 240);
      if (held) {
        const [ax, ay] = [(held.x - this.x) * 420 - this.vx * 34, (held.y - this.y) * 420 - this.vy * 34];
        this.vx = clamp(this.vx + ax * t, -FAST, FAST);
        this.vy = clamp(this.vy + ay * t, -FAST, FAST);
      } else this.vy += this.pull * t;
      this.x += this.vx * t;
      this.y += this.vy * t;
      if (this.flight > 0) {
        this.flight -= t;
        if (this.flight > 0) continue;
        [this.x, this.vx, this.y] = [home.x, this.vx * 0.12, home.y];
      }
      touches = this.meet() || touches;
      if (this.y > room.floor - r) {
        this.y = room.floor - r;
        if (this.vy > 90) room.hit?.(this.x, room.floor, this.vy, false);
        this.vy = this.vy > 60 ? -this.vy * 0.34 : 0;
        touches = true;
      }
      if (this.x < room.left + r || this.x > room.right - r) {
        this.x = clamp(this.x, room.left + r, room.right - r);
        this.vx *= -0.45;
      }
      // Its place is the lowest of a very flat hollow.
      if (!held && touches && Math.abs(this.y - home.y) < r * 0.5) this.vx += (-(this.x - home.x) * 3.2 - this.vx * 1.15) * t;
      if (touches) {
        const grip = 1 - Math.exp(-14 * t);
        this.wz += (this.vx / r - this.wz) * grip;
        if (!held) {
          this.wx *= Math.exp(-1.5 * t);
          this.wy *= Math.exp(-1.5 * t);
        }
      }
    }
    this.turn = turned(this.turn, this.wx * dt, this.wy * dt, this.wz * dt);
    if (held || this.flight > 0) return true;
    const slow = Math.hypot(this.vx, this.vy) < 26;
    const at = Math.hypot(this.x - home.x, this.y - home.y);
    if (slow && at > r * 0.4 && touches) {
      this.lost += dt;
      if (this.lost > 0.8) this.flick();
      return true;
    }
    this.lost = 0;
    if (slow && Math.hypot(this.wx, this.wy) < 1.4) {
      // Heavy on one side: it turns itself to where its galaxy is seen best.
      const [x, y, z] = backTo(this.turn);
      const k = 1 - Math.exp(-dt * 1.7);
      this.turn = turned(this.turn, x * k, y * k, z * k);
      if (Math.hypot(x, y, z) < 0.012 && at < 1.2 && Math.hypot(this.vx, this.vy) < 12) {
        Object.assign(this, { x: home.x, y: home.y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, turn: LEVEL });
        return false;
      }
    }
    return true;
  }

  /** Off the letters, along the way to them. */
  private meet(): boolean {
    const { room } = this;
    const deep = room.r - room.toLetters(this.x, this.y);
    if (deep <= 0) return false;
    const e = 2;
    let nx = room.toLetters(this.x + e, this.y) - room.toLetters(this.x - e, this.y);
    let ny = room.toLetters(this.x, this.y + e) - room.toLetters(this.x, this.y - e);
    const n = Math.hypot(nx, ny);
    [nx, ny] = n > 1e-3 ? [nx / n, ny / n] : [0, -1];
    this.x += nx * Math.min(deep, 14);
    this.y += ny * Math.min(deep, 14);
    const into = this.vx * nx + this.vy * ny;
    if (into < 0) {
      if (into < -50) room.hit?.(this.x - nx * room.r, this.y - ny * room.r, -into, true);
      const back = into < -50 ? 1.46 : 1;
      this.vx -= nx * into * back;
      this.vy -= ny * into * back;
    }
    return true;
  }
}

/** M, I and B on their springs: a knock runs from one to the next, like balls on strings. */
export class Letters {
  readonly at = [0, 0, 0];
  private readonly v = [0, 0, 0];

  knock(i: number, speed: number): void {
    this.v[i] += clamp(speed, -260, 260);
  }
  step(dt: number, gap: number): boolean {
    for (let left = dt; left > 1e-5; left -= 1 / 240) {
      const t = Math.min(left, 1 / 240);
      for (let i = 0; i < 3; i++) {
        this.v[i] += (-520 * this.at[i] - 9 * this.v[i]) * t;
        this.at[i] += this.v[i] * t;
      }
      for (let i = 0; i < 2; i++) {
        // They touch: what one has, the other gets.
        if (this.at[i] - this.at[i + 1] > gap && this.v[i] > this.v[i + 1]) [this.v[i], this.v[i + 1]] = [this.v[i + 1] * 0.94, this.v[i] * 0.94];
      }
    }
    const moves = this.at.some((x, i) => Math.abs(x) > 0.08 || Math.abs(this.v[i]) > 1.5);
    if (!moves) for (let i = 0; i < 3; i++) this.at[i] = this.v[i] = 0;
    return moves;
  }
}
