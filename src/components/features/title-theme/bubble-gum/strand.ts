/** One pulled strand of gum (pure). Css px and seconds. */
export interface Dot {
  x: number;
  y: number;
}

/** How long a strand hangs after the hand let go. */
const HANGS = 1.15;

export class Strand {
  readonly from: Dot;
  end: Dot;
  /** How far the middle hangs down. */
  sag = 0;
  private vx = 0;
  private vy = 0;
  private free = -1;
  done = false;

  constructor(from: Dot, end: Dot, private readonly k: number, private readonly wait = HANGS) {
    this.from = from;
    this.end = { ...end };
  }

  get length(): number {
    return Math.hypot(this.end.x - this.from.x, this.end.y - this.from.y);
  }

  /** The hand holds it there. */
  hold(x: number, y: number): void {
    this.end.x = x;
    this.end.y = y;
    this.free = -1;
  }

  /** `held`: the hand still has it. True while it lives. */
  step(dt: number, held: boolean): boolean {
    if (this.done) return false;
    const long = this.length;
    if (held) {
      this.sag += (long * 0.06 - this.sag) * Math.min(1, dt * 14);
      return true;
    }
    if (this.free < 0) this.free = 0;
    this.free += dt;
    const hang = Math.min(long * 0.34, 74 * this.k);
    this.sag += (hang - this.sag) * Math.min(1, dt * 3.4);
    if (this.free > this.wait) {
      // It lets go of the wall and runs home, faster and faster.
      const pull = 60 + (this.free - this.wait) * 900;
      this.vx += (this.from.x - this.end.x) * pull * dt;
      this.vy += (this.from.y - this.end.y) * pull * dt;
      const keep = Math.exp(-dt * 16);
      this.vx *= keep;
      this.vy *= keep;
      this.end.x += this.vx * dt;
      this.end.y += this.vy * dt;
      this.sag *= Math.exp(-dt * 7);
      if (this.length < 7 * this.k || this.free > this.wait + 1.6) this.done = true;
    }
    return !this.done;
  }

  /** Radius of its middle: the longer the thinner. */
  get thin(): number {
    return Math.max(1.25, 7.6 * this.k * Math.sqrt(46 / (46 + this.length / this.k)));
  }
}
