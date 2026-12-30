/** The movement of the roll (pure): it has weight, runs on after a pull and always comes to rest on the title. */
export class Roll {
  /** Css px it has run, down. */
  at = 0;
  /** 0 every hole is seen .. 1 so fast that holes are streaks and the title stands still. */
  blur = 0;
  private speed = 0;
  /** Where it comes to rest: a whole number of loops. */
  private goal = 0;
  private held = -9;
  private pulled = 0;
  private turned: { from: number; to: number; t: number; long: number } | null = null;

  constructor(readonly loop: number) {}

  /** The hand moves the paper by `dy`. */
  pull(dy: number, now: number): void {
    if (dy === 0) return;
    this.turned = null;
    this.at += dy;
    this.pulled += dy;
    this.held = now;
  }
  /** One whole loop by itself, in `long` seconds. */
  turn(loops: number, long: number): void {
    const from = this.at;
    this.turned = { from, to: (Math.round(from / this.loop) + loops) * this.loop, t: 0, long };
  }
  /** The third go: `much` 0..1 of full speed; 0 lets it run out at once. */
  wild(much: number, dt: number): void {
    this.turned = null;
    const want = much > 0 ? 90 + 5200 * much ** 3 : 0;
    this.speed = want;
    this.at += want * dt;
    this.blur = Math.max(0, Math.min(1, (want - 500) / 900));
    if (much === 0) this.at = this.goal = Math.round(this.at / this.loop) * this.loop;
  }
  step(dt: number, now: number): boolean {
    if (this.turned) {
      const u = this.turned;
      u.t = Math.min(1, u.t + dt / u.long);
      // Starts with a jerk, ends with one notch too far and back.
      const e = u.t < 0.92 ? 1.012 * (1 - (1 - u.t / 0.92) ** 2 * (1 + (0.6 * u.t) / 0.92)) : 1.012 - 0.012 * ((u.t - 0.92) / 0.08);
      this.at = u.from + (u.to - u.from) * e;
      if (u.t < 1) return true;
      this.at = this.goal = u.to;
      this.turned = null;
      this.speed = 0;
      this.normal();
      return false;
    }
    if (now - this.held < 0.09) {
      if (dt > 0) this.speed += (this.pulled / dt - this.speed) * 0.35;
      this.pulled = 0;
      this.goal = Math.round((this.at + this.speed * 0.35) / this.loop) * this.loop;
      return true;
    }
    const far = this.at - this.goal;
    if (Math.abs(far) < 0.25 && Math.abs(this.speed) < 3) {
      this.at = this.goal;
      this.speed = 0;
      this.normal();
      return false;
    }
    const k = 5.5;
    for (let left = Math.min(dt, 0.1); left > 0; left -= 0.008) {
      const h = Math.min(0.008, left);
      this.speed += (-k * k * (this.at - this.goal) - 1.7 * k * this.speed) * h;
      this.at += this.speed * h;
    }
    return true;
  }
  /** Keeps the number small: every loop is the same. */
  private normal(): void {
    this.at = this.goal = this.at % this.loop === 0 ? 0 : this.at;
  }
}
