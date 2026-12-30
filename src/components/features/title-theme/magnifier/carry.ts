/** The glass in a hand (pure): heavy, it comes after the hand, is lifted while it is carried and laid down again. */
import { clamp, type Point } from "../kit/geometry";

const STEP = 1 / 240;

export class Carried {
  x: number;
  y: number;
  /** 0 it lies there, 1 it is held up. */
  lift = 0;
  turn: number;
  /** It has just been laid down. */
  landed: (() => void) | null = null;
  private vx = 0;
  private vy = 0;
  private vl = 0;
  private vt = 0;
  private to: Point;
  private up = 0;
  private firm = 1;
  private owed = 0;

  constructor(at: Point, private readonly rest: number) {
    this.x = at.x;
    this.y = at.y;
    this.to = { ...at };
    this.turn = rest;
  }
  /** Held up by `up` (0..1) on its way there; `firm`: how closely it follows. */
  go(x: number, y: number, up: number, firm = 1): void {
    this.to = { x, y };
    this.up = up;
    this.firm = firm;
  }
  lay(): void {
    this.up = 0;
  }
  /** A knock on the handle. */
  knock(much: number): void {
    this.vt += much;
  }
  get resting(): boolean {
    return this.up === 0 && this.lift === 0 && this.vx === 0 && this.vy === 0 && this.vt === 0 && this.x === this.to.x && this.y === this.to.y;
  }
  step(dt: number): void {
    if (this.resting) return;
    this.owed = Math.min(0.1, this.owed + dt);
    const pull = 58 * this.firm;
    const drag = 2 * Math.sqrt(pull) * 0.86;
    while (this.owed >= STEP) {
      this.owed -= STEP;
      this.vx += ((this.to.x - this.x) * pull - this.vx * drag) * STEP;
      this.vy += ((this.to.y - this.y) * pull - this.vy * drag) * STEP;
      this.x += this.vx * STEP;
      this.y += this.vy * STEP;
      // Brass falls faster than a hand lifts it, and it hops once.
      this.vl += (this.up > this.lift ? (this.up - this.lift) * 90 - this.vl * 17 : this.up > 0 ? (this.up - this.lift) * 60 - this.vl * 15 : -13) * STEP;
      this.lift += this.vl * STEP;
      if (this.lift < 0) {
        if (this.vl < -0.5) {
          this.landed?.();
          this.vl *= -0.22;
        } else this.vl = 0;
        this.lift = 0;
      }
      const lean = this.rest + clamp(-this.vx * 0.00042 + this.vy * 0.0003, -0.5, 0.5);
      this.vt += ((lean - this.turn) * 70 - this.vt * 9) * STEP;
      this.turn += this.vt * STEP;
    }
    if (this.up === 0 && this.lift < 0.004 && Math.hypot(this.to.x - this.x, this.to.y - this.y) < 0.15 && Math.hypot(this.vx, this.vy) < 1.5 && Math.abs(this.turn - this.rest) < 0.002 && Math.abs(this.vt) < 0.02) {
      Object.assign(this, { x: this.to.x, y: this.to.y, lift: 0, turn: this.rest });
      this.vx = this.vy = this.vl = this.vt = 0;
    }
  }
}
