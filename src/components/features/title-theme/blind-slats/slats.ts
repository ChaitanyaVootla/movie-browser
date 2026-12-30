/** The blind as a body (pure): every slat is a stiff, springy strip that bends up and down and turns on its cords. */

/** Pieces along a slat. */
export const PIECES = 64;
const SUB = 1 / 240;
/** Up and down: how fast it swings back and how soon that is over. */
const [LIFT, LIFT_LOSS, STIFF] = [250, 4.6, 3400];
const [TURN, TURN_LOSS, TWIST] = [92, 2.3, 2600];
/** Two slats touch when they are this near, in slat distances. */
export const TOUCH = 0.3;

/** What pushes the slats apart: at piece `u`, height `v` (slat distances from slat 0), so wide and so far. */
export interface Finger {
  u: number;
  v: number;
  wide: number;
  open: number;
}

export class Slats {
  readonly lift: Float32Array;
  readonly turn: Float32Array;
  private readonly rise: Float32Array;
  private readonly spin: Float32Array;
  /** The angle each slat wants. */
  readonly want: Float32Array;
  private owed = 0;

  constructor(readonly count: number, angle: number) {
    const size = count * PIECES;
    [this.lift, this.turn, this.rise, this.spin] = [0, 0, 0, 0].map(() => new Float32Array(size)) as [Float32Array, Float32Array, Float32Array, Float32Array];
    this.turn.fill(angle);
    this.want = new Float32Array(count).fill(angle);
  }

  /** A blow at piece `u`, slat height `v`: `up` in slat distances a second, `spin` in radians a second. */
  hit(u: number, v: number, wide: number, high: number, up: number, spin: number): void {
    for (let i = 0; i < this.count; i++) {
      const dv = (i - v) / high;
      if (Math.abs(dv) > 2.6) continue;
      for (let j = 0; j < PIECES; j++) {
        const much = Math.exp(-(((j - u) / wide) ** 2) - dv * dv);
        this.rise[i * PIECES + j] += up * much;
        this.spin[i * PIECES + j] += spin * much;
      }
    }
  }

  /** True while something moves enough to be seen. */
  step(dt: number, finger: Finger | null): boolean {
    this.owed = Math.min(this.owed + dt, 0.05);
    while (this.owed >= SUB) {
      this.owed -= SUB;
      this.tick(finger);
    }
    let [fast, off] = [0, 0];
    for (let o = 0; o < this.lift.length; o++) {
      fast = Math.max(fast, Math.abs(this.rise[o]), Math.abs(this.spin[o]));
      off = Math.max(off, Math.abs(this.want[Math.floor(o / PIECES)] - this.turn[o]));
    }
    return fast > 0.05 || off > 0.02;
  }

  private tick(finger: Finger | null): void {
    const { lift, turn, rise, spin, want, count } = this;
    for (let i = 0; i < count; i++) {
      const row = i * PIECES;
      const from = finger ? i - finger.v : 0;
      const near = finger ? finger.open * Math.exp(-((Math.max(0, Math.abs(from) - 0.5) / 1.5) ** 2)) : 0;
      for (let j = 0; j < PIECES; j++) {
        const o = row + j;
        const [a, b] = [j > 0 ? o - 1 : o, j < PIECES - 1 ? o + 1 : o];
        let push = -LIFT * lift[o] - LIFT_LOSS * rise[o] + STIFF * (lift[a] + lift[b] - 2 * lift[o]);
        if (finger && near > 0.02) {
          const g = Math.exp(-(((j - finger.u) / finger.wide) ** 2));
          if (g > 0.03) push += (Math.sign(from || 1) * near * g - lift[o]) * 2600 * g - rise[o] * 70 * g;
        }
        rise[o] += push * SUB;
        spin[o] += (TURN * (want[i] - turn[o]) - TURN_LOSS * spin[o] + TWIST * (turn[a] + turn[b] - 2 * turn[o])) * SUB;
      }
    }
    for (let o = 0; o < lift.length; o++) {
      lift[o] += rise[o] * SUB;
      turn[o] += spin[o] * SUB;
    }
    // Slats cannot go through each other: they share the way and the blow, and it turns them a little.
    for (let o = 0; o < lift.length - PIECES; o++) {
      const p = o + PIECES;
      const over = lift[o] - lift[p] - (1 - TOUCH);
      if (over <= 0) continue;
      lift[o] -= over / 2;
      lift[p] += over / 2;
      const meet = rise[o] - rise[p];
      if (meet > 0) {
        rise[o] -= meet * 0.75;
        rise[p] += meet * 0.75;
        spin[o] += meet * 0.12;
        spin[p] -= meet * 0.12;
      }
    }
  }
}
