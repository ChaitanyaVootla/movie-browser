/** The lamp behind the glass (pure): it runs along its rail after the hand, with weight, and swings. */

/** Units per second squared per unit off, and how much of the speed goes. */
const PULL = 26;
const DRAG = 7.4;
const SWING = 42;
const SWING_DRAG = 2.6;
/** How far a hard start tips it, radians per unit of pull. */
const TIPS = 0.003;

export class Lamp {
  v = 0;
  /** Radians off the vertical, positive = its light falls to the right. */
  tilt = 0;
  private w = 0;

  constructor(public x: number) {}

  /** A shove, units per second. */
  shove(v: number): void {
    this.v += v;
  }

  /** True while it moves. */
  step(dt: number, to: number): boolean {
    // Fixed small steps: a slow frame must not throw it.
    for (let left = Math.min(dt, 0.1); left > 1e-5; left -= 0.008) {
      const h = Math.min(left, 0.008);
      const a = (to - this.x) * PULL - this.v * DRAG;
      this.v += a * h;
      this.x += this.v * h;
      this.w += (-this.tilt * SWING - this.w * SWING_DRAG - a * TIPS * SWING * 0.12) * h;
      this.tilt = Math.max(-0.5, Math.min(0.5, this.tilt + this.w * h));
    }
    const moves = Math.abs(to - this.x) > 0.3 || Math.abs(this.v) > 1 || Math.abs(this.tilt) > 0.004 || Math.abs(this.w) > 0.01;
    if (!moves) {
      this.x = to;
      this.v = this.w = this.tilt = 0;
    }
    return moves;
  }
}
