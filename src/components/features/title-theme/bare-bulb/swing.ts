/** A bulb on its cord (pure): a weak pendulum in two directions that a hand can push, hold and let go. */
import { clamp } from "../kit/geometry";

const STEP = 1 / 240;
/** One swing to and fro takes about this long, s. */
const PERIOD = 2.15;
const PULL = ((2 * Math.PI) / PERIOD) ** 2;
/** It loses this share of its swing each second. */
const LOSS = 0.52;
/** And more once it hardly swings: the stiff cord brings it to rest. */
const STIFF = 1.7;

export class Pendulum {
  /** To the right, and off the wall towards us; radians. */
  x = 0;
  z = 0;
  private vx = 0;
  private vz = 0;
  private goal: number | null = null;
  private held = 0;
  private owed = 0;

  /** `most`: as far out as it can go, radians. */
  constructor(private readonly most: number) {}

  /** The hand has it: it hangs at this angle for the next moment. */
  hold(angle: number): void {
    this.goal = clamp(angle, -this.most, this.most);
    this.held = 0.16;
  }
  /** Out by about this many radians. */
  push(x: number, z: number): void {
    const w = Math.sqrt(PULL);
    this.vx = clamp(this.vx + x * w, -this.most * w, this.most * w);
    this.vz = clamp(this.vz + z * w, -0.4 * w, 0.4 * w);
  }
  get resting(): boolean {
    return this.x === 0 && this.z === 0 && this.vx === 0 && this.vz === 0;
  }
  step(dt: number): void {
    if (this.resting && this.held <= 0) return;
    this.owed = Math.min(0.1, this.owed + dt);
    const small = Math.hypot(this.x, this.vx / Math.sqrt(PULL)) / 0.075;
    const loss = LOSS + STIFF * Math.exp(-small * small);
    while (this.owed >= STEP) {
      this.owed -= STEP;
      this.held -= STEP;
      if (this.held > 0 && this.goal !== null) this.vx += ((this.goal - this.x) * 420 - this.vx * 34) * STEP;
      else this.vx += (-PULL * Math.sin(this.x) - loss * this.vx) * STEP;
      this.vz += (-PULL * 1.13 * this.z - loss * 1.3 * this.vz) * STEP;
      this.x = clamp(this.x + this.vx * STEP, -this.most, this.most);
      this.z += this.vz * STEP;
    }
    if (this.held <= 0 && Math.hypot(this.x, this.vx * 0.35) < 0.0035 && Math.hypot(this.z, this.vz * 0.35) < 0.0045) this.x = this.z = this.vx = this.vz = 0;
  }
}
