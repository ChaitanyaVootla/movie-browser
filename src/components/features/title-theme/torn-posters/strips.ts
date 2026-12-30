/**
 * Tearing paper off a wall (pure): a strip comes loose along the way of a hand. Its loose end stays at the hand, the fold
 * runs after it, and between them one sees its back. Let go, it tears through and sails down.
 */
import { clamp, type Point } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";

/** How a piece of paper lies on the picture: hinge, direction, length and half width as one sees them, height over the wall. */
export interface Flap {
  x: number;
  y: number;
  /** From the hinge to the loose end, radians, 0 = right, PI / 2 = down. */
  turn: number;
  long: number;
  half: number;
  lift: number;
  /** 1 = its back faces us, -1 = the printed side. */
  side: number;
  seed: number;
}

/** What takes the paper off: a line from a to b, this half wide, so many layers deep. */
export type Rip = (ax: number, ay: number, bx: number, by: number, half: number, layers: number) => void;

/** The fold stays this share of the way behind the hand: the rest is the loose end one looks at. */
const BEHIND = 0.3;
const RUN_ON = 2600;
/** A strip begins as a nick and gets wider on its way. */
const NICK = 20;

export class Tear {
  private readonly path: Point[] = [];
  private readonly ways: number[] = [];
  private torn = 0;
  private held = true;
  /** Seconds since the hand last moved it. */
  idle = 0;

  constructor(private readonly half: number, private readonly layers: number, readonly seed: number) {}

  get way(): number {
    return this.ways[this.ways.length - 1] ?? 0;
  }
  pull(x: number, y: number): void {
    const last = this.path[this.path.length - 1];
    const step = last ? Math.hypot(x - last.x, y - last.y) : 0;
    if (last && step < 1) return;
    this.path.push({ x, y });
    this.ways.push(this.way + step);
    this.idle = 0;
  }
  letGo(): void {
    this.held = false;
  }
  private at(way: number): Point {
    const i = this.ways.findIndex((w) => w >= way);
    if (i < 0) return this.path[this.path.length - 1];
    if (i === 0) return this.path[0];
    const k = (way - this.ways[i - 1]) / Math.max(1e-6, this.ways[i] - this.ways[i - 1]);
    const [a, b] = [this.path[i - 1], this.path[i]];
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  }
  private halfAt(way: number): number {
    // Off the wall it runs out to a point.
    const end = this.held ? 1 : clamp(0.12 + (this.way - way) / (this.half * 2.2), 0, 1);
    return this.half * clamp(0.3 + way / 210, 0, 1) * end * (0.92 + 0.14 * Math.sin(way / 37 + this.seed * 9));
  }

  /** Tears up to where the fold is now. True when it has come off. */
  step(dt: number, rip: Rip): boolean {
    this.idle += dt;
    if (this.way < 2) return !this.held;
    const goal = this.held ? this.way * (1 - BEHIND) : this.way;
    const to = Math.min(goal, this.held ? goal : this.torn + RUN_ON * dt);
    while (this.torn < to - 0.5) {
      const next = Math.min(to, this.torn + 16);
      const [a, b] = [this.at(this.torn), this.at(next)];
      // Now and then it takes one more layer with it.
      const deep = this.layers + 0.85 * Math.max(0, Math.sin(this.torn / 61 + this.seed * 40) - 0.35);
      rip(a.x, a.y, b.x, b.y, NICK * 0.3 + this.halfAt(next), deep);
      this.torn = next;
    }
    return !this.held && this.torn >= this.way - 0.6;
  }

  /** The loose end between fold and hand. */
  flap(): Flap | null {
    if (this.way < 14) return null;
    const [f, p] = [this.at(this.torn), this.path[this.path.length - 1]];
    const from = Math.hypot(p.x - f.x, p.y - f.y) < 12 ? this.at(Math.max(0, this.torn - 40)) : f;
    const long = clamp(Math.hypot(p.x - f.x, p.y - f.y), 26, 230);
    return { x: f.x, y: f.y, turn: Math.atan2(p.y - from.y, p.x - from.x), long, half: this.halfAt(this.torn) * 0.72, lift: Math.min(46, 10 + long * 0.3), side: 1, seed: this.seed };
  }
}

/** A strip that is off: it falls like paper, never faster than the air lets it, and turns over on its way. */
export class Falling {
  private vx: number;
  private vy: number;
  private roll = 0;
  private readonly rolls: number;
  private readonly spin: number;
  private age = 0;
  private x: number;
  private y: number;
  private turn: number;

  constructor(private readonly flap: Flap, rng: Rng, push = 1) {
    this.vx = Math.cos(flap.turn) * between(rng, 90, 210) * push;
    this.vy = Math.sin(flap.turn) * between(rng, 60, 160) * push - 60;
    this.rolls = between(rng, 2.6, 5.4) * (rng() < 0.5 ? -1 : 1);
    this.spin = between(rng, -1.5, 1.5);
    this.turn = flap.turn;
    // The middle of it moves, not its hinge.
    this.x = flap.x + (Math.cos(flap.turn) * flap.long) / 2;
    this.y = flap.y + (Math.sin(flap.turn) * flap.long) / 2;
  }
  /** False when it has left the hero. */
  step(dt: number, height: number): boolean {
    this.age += dt;
    const flat = Math.abs(Math.cos(this.roll));
    this.vy += 1150 * dt;
    this.vy *= Math.exp(-dt * (1.1 + 1.9 * flat));
    this.vx += Math.sin(this.roll * 2) * 420 * dt;
    this.vx *= Math.exp(-dt * 1.5);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.roll += this.rolls * dt;
    this.turn += this.spin * dt;
    return this.y < height + 160 && this.age < 4;
  }
  shape(): Flap {
    const { flap } = this;
    const c = Math.cos(this.roll);
    const full = Math.max(flap.long, flap.half * 2.4) * clamp(1 + this.age * 1.4, 1, 1.35);
    return {
      x: this.x - (Math.cos(this.turn) * full) / 2, y: this.y - (Math.sin(this.turn) * full) / 2, turn: this.turn, long: full,
      half: flap.half * Math.max(0.12, Math.abs(c)), lift: Math.min(90, flap.lift + this.age * 70), side: c >= 0 ? 1 : -1, seed: flap.seed,
    };
  }
}
