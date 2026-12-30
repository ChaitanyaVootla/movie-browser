/** Sea tail: what she does. She stands, looks round, slips under, glides as a shadow, comes up, strikes. Pure. */
import { clamp, stepSpring, type Rng, type Spring } from "../kit";
import type { Timeline } from "../kit/surface/events";
import { berth, nearness, type Air, type SeaScene } from "./place";
import { FLUKE, KEYS, layLine, newLine, REST, tipOf, type Key, type Line, type Pose } from "./pose";
import type { Sea } from "./sea";

type State = "stand" | "sink" | "glide" | "rise" | "gone";

/** Out of sight: a little below the surface, folded. */
const HIDDEN = -0.1;
const FOLDED: Partial<Pose> = { spread: 0.34, curl: -0.25, b2: 0.05 };
/** How fast each part answers, times a second. */
const HZ: Partial<Record<Key, number>> = { up: 0.5, spread: 0.8, curl: 0.8, turn: 0.55 };

export class Swimmer {
  x: number;
  y: number;
  state: State;
  readonly line: Line = newLine();
  /** 1 while she is a shadow under the water. */
  shade = 0;
  swim = 0.6;
  private much = 0;
  private readonly now: Record<Key, Spring>;
  private want: Pose;
  private cap = 1;
  private to: { x: number; y: number; up: number };
  private fast = 0;
  private wet = 0;
  private wake = 0;
  private look = [0, 0];
  /** What she does when she has arrived under the water, and when she stands again. */
  private then: (() => void) | null = null;
  private risen: (() => void) | null = null;
  /** Counts what she was told to do: older plans are void. */
  private plan = 0;

  constructor(readonly s: SeaScene, private readonly air: Air, private readonly rng: Rng, private readonly time: Timeline, private readonly sea: Sea, private readonly own: Partial<Pose> = {}, start?: { x: number; y: number; up: number }) {
    const at = start ?? { ...s.home, up: 1 };
    [this.x, this.y, this.cap, this.to] = [at.x, at.y, at.up, at];
    this.state = start ? "gone" : "stand";
    this.want = { ...this.rest(), ...(start ? { ...FOLDED, up: HIDDEN } : {}) };
    this.now = Object.fromEntries(KEYS.map((k) => [k, { x: this.want[k], v: 0 }])) as Record<Key, Spring>;
    this.lay();
  }

  private rest = (): Pose => ({ ...REST, ...this.own, up: this.cap });
  pose = (): Pose => Object.fromEntries(KEYS.map((k) => [k, this.now[k].x])) as Pose;
  /** Css px of one tail unit where she is. */
  get size(): number {
    return this.s.size * nearness(this.s, this.y);
  }
  private lay(): void {
    layLine(this.pose(), this.swim, this.much, this.line);
  }

  /** She turns to a point. */
  lookAt(x: number, y: number): void {
    if (this.state !== "stand") return;
    const k = this.size;
    const l = [clamp((x - this.x) / (300 * k), -1, 1), clamp((this.y - 190 * k - y) / (220 * k), -1, 1)];
    if (Math.abs(l[0] - this.look[0]) + Math.abs(l[1] - this.look[1]) < 0.01) return;
    this.look = l;
    const r = this.rest();
    this.want = { ...r, a1: r.a1 + l[0] * 0.2, a2: r.a2 + 0.3 + l[0] * 0.62, a0: r.a0 + l[0] * 0.05, turn: r.turn - 0.15 + l[0] * 0.75, curl: r.curl + l[1] * 0.35, b2: r.b2 - l[1] * 0.28 };
    const mine = ++this.plan;
    this.time.after(5, () => mine === this.plan && this.state === "stand" && this.calm());
  }
  calm(): void {
    this.look = [0, 0];
    this.want = this.rest();
  }
  /** A small beat of the fluke. */
  flick(much: number): void {
    if (this.state !== "stand") return;
    this.now.a2.v += much * 4.6;
    this.now.turn.v -= much * 3;
    this.now.curl.v += Math.abs(much) * 5;
    this.wet = Math.max(this.wet, 0.8);
  }

  /** Slips under and comes up at the free place nearest to (x, y). */
  goTo(x: number, y: number, risen?: () => void): void {
    this.go(berth(this.s, this.air, x, y), risen);
  }
  goHome(risen?: () => void): void {
    this.go({ ...this.s.home, up: 1 }, risen);
  }
  private go(to: { x: number; y: number; up: number }, risen?: () => void): void {
    this.plan++;
    this.to = to;
    this.then = null;
    this.risen = risen ?? null;
    if (this.state === "gone") this.surface();
    else if (this.state !== "glide") this.dive(Math.sign(to.x - this.x) || 1);
  }
  private dive(side: number): void {
    this.state = "sink";
    this.look = [0, 0];
    this.want = { ...this.rest(), ...FOLDED, up: HIDDEN, a0: 0.1 + side * 0.25, a1: side * 0.42, a2: side * 0.2, turn: this.now.turn.x * 0.5 };
  }
  private surface(): void {
    this.state = "rise";
    this.cap = this.to.up;
    [this.x, this.y] = [this.to.x, this.to.y];
    this.now.a2.x = this.rest().a2 * 0.2;
    this.want = { ...this.rest(), spread: 0.5 };
    this.wet = 1;
    const mine = this.plan;
    this.time.after(0.55, () => mine === this.plan && this.state !== "sink" && (this.want = this.rest()));
  }
  /** Under, and not to come up by herself. */
  leave(): void {
    this.plan++;
    this.then = () => {
      this.state = "gone";
    };
    this.to = { x: this.x, y: this.y, up: this.cap };
    if (this.state !== "gone") this.dive(1);
  }

  /** Lifts the fluke, whips it down on the water at that side, and slips under. */
  strike(side: number, size: number, after?: () => void): void {
    if (this.state === "gone" || this.state === "glide" || this.state === "sink") return;
    const mine = ++this.plan;
    const still = () => mine === this.plan;
    this.state = "stand";
    this.want = { ...this.rest(), a0: -side * 0.1, a1: -side * 0.30, a2: -side * 0.62, turn: -side * 0.2, curl: 0.55, b2: 0.3 };
    this.fast = 1.9;
    this.time.after(0.34, () => {
      if (!still()) return;
      this.fast = 3.1;
      this.want = { ...this.rest(), a0: side * 0.42, a1: side * 1.12, a2: side * 2.95, b1: 0.12, b2: 0.35, turn: side * 0.5, curl: -0.5, up: this.cap * 0.94 };
    });
    this.time.after(0.60, () => {
      if (!still()) return;
      const k = this.size;
      const tip = tipOf(this.line);
      // Beside the title she keeps the heaviest water off the texts under it.
      const right = this.s.ink.left + this.s.ink.width;
      const least = this.x > right ? right + 4 : 0;
      const at = { x: Math.max(least, this.x + clamp(tip[0], -190, 190) * k), y: this.y + 8 * k };
      this.sea.strike(at.x, at.y, size * k, Math.sign(this.s.ink.left + this.s.ink.width / 2 - at.x) * 0.8);
      this.fast = 0;
      this.dive(side);
      this.then = after ?? (() => this.goHome());
      this.to = { x: this.x, y: this.y, up: this.cap };
    });
  }

  /** What drips from her: from the edge of the fluke, and down her body. */
  private drip(dt: number): void {
    const k = this.size;
    const [root, along] = [this.line.root, this.line.along];
    this.wake += dt * this.wet * 62;
    const open = this.now.spread.x;
    while (this.wake > 1) {
      this.wake--;
      const q = this.rng() * 2 - 1;
      const phi = q * (0.3 + 0.62 * open);
      const reach = FLUKE * (0.4 + 0.5 * Math.abs(q));
      const [c, n] = [Math.cos(phi) * reach, Math.sin(phi) * reach];
      const [x, y] = [root[0] + along[0] * c + along[1] * n, root[1] + along[1] * c - along[0] * n];
      if (y > 12) this.sea.spray(1, this.x + x * k, this.y - y * k, { wide: 8 * k, speed: 22, angle: Math.PI / 2, spread: 0.6, size: 1.7 * k, floor: this.y + 6 * k, life: 1.4 });
    }
  }

  step(dt: number): boolean {
    let moves = false;
    const before = this.now.up.x;
    for (const key of KEYS) {
      const hz = this.fast && key !== "up" ? this.fast : (HZ[key] ?? 0.62);
      const sp = this.now[key];
      stepSpring(sp, this.want[key], dt, hz, this.fast ? 0.72 : key === "up" ? 1 : 0.62);
      if (Math.abs(sp.x - this.want[key]) > 0.0025 || Math.abs(sp.v) > 0.006) moves = true;
    }
    const speed = (this.now.up.x - before) / Math.max(dt, 1e-4);
    const busy = this.state === "sink" || this.state === "glide" || this.state === "rise" ? 1 : 0;
    const bend = clamp(Math.abs(speed) * 0.35, 0, 0.17);
    this.much += (bend - this.much) * (1 - Math.exp(-dt * 3));
    if (this.much < 0.0015 && !busy) this.much = 0;
    this.swim += dt * 4.4 * Math.min(1, this.much * 14);
    moves ||= this.much > 0;
    this.shade += ((this.state === "glide" || this.state === "sink" ? 1 : 0) - this.shade) * (1 - Math.exp(-dt * 4));
    if (this.shade < 0.004) this.shade = 0;
    else moves = true;
    const k = this.size;
    if ((this.state === "sink" || this.state === "rise") && Math.abs(speed) > 0.12 && this.rng() < dt * 5) this.sea.ring(this.x, this.y, 0.35 + 0.35 * k);
    if (this.state === "sink" && this.now.up.x < 0.0) {
      this.state = "glide";
      this.sea.ring(this.x, this.y, 0.7);
    }
    if (this.state === "glide") {
      const [dx, dy] = [this.to.x - this.x, this.to.y - this.y];
      const d = Math.hypot(dx, dy);
      const go = Math.min(d, dt * clamp(d * 3.4, 90, 520));
      if (d > 3) {
        this.x += (dx / d) * go;
        this.y += (dy / d) * go;
        if (this.rng() < dt * 9) this.sea.ring(this.x, this.y, 0.3);
      } else if (this.then) {
        const then = this.then;
        this.then = null;
        then();
      } else this.surface();
      moves = true;
    }
    if (this.state === "rise") {
      moves = true;
      if (this.now.up.x > this.cap * 0.93) {
        this.state = "stand";
        const risen = this.risen;
        this.risen = null;
        risen?.();
      }
    }
    if (this.wet > 0) {
      if (this.state !== "glide") this.drip(dt);
      this.wet = Math.max(0, this.wet - dt * 0.42);
      moves = true;
    }
    this.lay();
    return moves && this.state !== "gone";
  }
  /** Nothing of her is over the water. */
  get hidden(): boolean {
    return this.state === "gone" || this.state === "glide";
  }
}
