/** The scroll's state (pure): the roll, the gust in the paper, the ink on it and the trick of the third click. */
import { clamp, lerp, smoothstep, type Point } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";
import { isOff, marksOf, type Mark, type Wet } from "./ink";
import { midAt, type ScrollScene } from "./layout";
import { sign } from "./signs";
import type { Smoke } from "./smoke";

/** The trick: rolled up, hidden in smoke, open again. Seconds. */
const SHUT = 0.42;
const OPENS = 0.98;
const DONE = 2.5;
const MOST_POINTS = 380;

export class Scroll {
  /** Where the roll is, and how fast. */
  x: number;
  v = 0;
  wave = 0;
  phase = 0;
  now = 0;
  marks: Mark[] = [];
  /** The hand's ink where it lies on the letters. */
  over: Wet[] = [];
  /** Seconds into the trick; negative = none. */
  trick = -1;
  /** True when the ink has to be painted again. */
  wet = true;
  private brush: Mark | null = null;
  private pull: number | null = null;
  private w = 0;
  private next = 0;

  constructor(readonly scene: ScrollScene, private readonly rng: Rng, private readonly smoke: Smoke) {
    this.x = scene.open;
    this.write(-60);
  }

  private get turn(): number {
    return -Math.atan(this.scene.climb);
  }

  /** All signs of the columns, one after the other from `after` on. */
  private write(after: number): void {
    this.scene.signs.forEach((_, i) => this.marks.push(...this.small(i, after + i * 0.13).map((m) => ({ ...m, home: i }))));
  }

  /** The sign of place `i`; the last place holds a small red seal. */
  private small(i: number, after: number): Mark[] {
    const { signs, size } = this.scene;
    const p = signs[i];
    const how = { born: this.now, life: Infinity };
    if (i > 3 && i === signs.length - 1) return this.seal(p.x, p.y, size * 0.8, how).map((m) => ({ ...m, after: after + 0.02 }));
    return marksOf(sign(this.rng, (i * 2 + this.next * 3) % 5), p.x, p.y, size, this.turn, how, after, 0.8);
  }

  /** A stamp: a sign in a frame, there at once. */
  private seal(x: number, y: number, size: number, how: { born: number; life: number }): Mark[] {
    const [e, w] = [0.47, 0.05];
    const frame: [number, number, number][][] = [[[-e, -e, w], [e, -e, w]], [[e, -e, w], [e, e, w]], [[e, e, w], [-e, e, w]], [[-e, e, w], [-e, -e, w]]];
    const inner = sign(this.rng).map((s) => s.map(([a, b, c]) => [a * 0.8, b * 0.8, c * 1.05] as [number, number, number]));
    return marksOf([...frame, ...inner], x, y, size, this.turn, how).map((m) => ({ ...m, red: true, after: 0.02, writes: 0.01 }));
  }

  /** The paper drinks what stands within `far` and `high` of (x, y) and it is written again later. */
  private clear(x: number, y: number, far: number, high: number, later: number): void {
    this.scene.signs.forEach((p, i) => {
      if (Math.abs(p.x - x) > far || Math.abs(p.y - y) > high) return;
      this.drink((m) => m.home === i, 0.45);
      this.marks.push(...this.small(i, later + i * 0.1).map((m) => ({ ...m, home: i })));
    });
  }

  private drink(which: (m: Mark) => boolean, inside: number): void {
    for (const m of this.marks) {
      if (!which(m)) continue;
      // Not yet written: never mind it.
      if (this.now < m.born + m.after) m.life = 0;
      else m.life = Math.min(m.life, this.now - m.born + inside);
    }
  }

  onRoll(p: Point): boolean {
    const { r, half } = this.scene;
    return Math.abs(p.x - this.x) < r * 1.7 && Math.abs(p.y - midAt(this.scene, p.x)) < half + r;
  }

  onPaper(p: Point): boolean {
    return p.x < this.x - this.scene.r * 0.6 && Math.abs(p.y - midAt(this.scene, p.x)) < this.scene.half * 0.97;
  }

  /** The hand holds the roll. */
  hold(x: number): void {
    const { open, r } = this.scene;
    if (this.trick < 0) this.pull = clamp(x, open * 0.3, open + r * 0.6);
  }

  letGo(): void {
    this.pull = null;
    this.brush = null;
  }

  /** The hand runs over the paper at `speed` px/s: slow is a full wet brush, quick a dry one. */
  draw(p: Point, speed: number): void {
    if (this.trick >= 0) return;
    if (!this.onPaper(p)) {
      this.brush = null;
      this.wave = Math.max(this.wave, Math.min(0.5, speed / 3000));
      return;
    }
    const most = this.scene.phone ? 7.5 : clamp(this.scene.half * 0.13, 9, 19);
    const to = most * lerp(1, 0.5, smoothstep(300, 2000, speed));
    const last = this.brush?.points[this.brush.points.length - 1];
    if (!this.brush || !last) {
      this.w = most * 0.75;
      this.brush = { points: [[p.x, p.y, this.w]], after: 0, writes: 0, born: this.now, life: 3.6, dry: 0 };
      this.marks.push(this.brush);
      this.over.push({ points: [[p.x, p.y, this.w, this.now]], dry: 0 });
    } else {
      const far = Math.hypot(p.x - last[0], p.y - last[1]);
      if (far < 4) return;
      const n = Math.max(1, Math.round(far / 16));
      const was = this.w;
      this.w += (to - this.w) * Math.min(1, far / 60);
      for (let i = 1; i <= n; i++) this.brush.points.push([lerp(last[0], p.x, i / n), lerp(last[1], p.y, i / n), lerp(was, this.w, i / n)]);
      const wet = this.over[this.over.length - 1];
      for (let i = 1; i <= n; i++) wet?.points.push([lerp(last[0], p.x, i / n), lerp(last[1], p.y, i / n), lerp(was, this.w, i / n), this.now]);
      this.brush.dry = Math.max(this.brush.dry ?? 0, smoothstep(800, 2200, speed) * 0.75);
      if (wet) wet.dry = this.brush.dry;
      this.brush.life = this.now - this.brush.born + 3.6;
      if (speed > 900 && this.rng() < 0.4) this.drops(p.x, p.y, 1, most * 2.2, 3, 0.3);
      if (this.brush.points.length > 70) {
        const end = this.brush.points[this.brush.points.length - 1];
        this.brush = { ...this.brush, points: [[...end]], born: this.now, life: 3.6 };
        this.marks.push(this.brush);
      }
    }
    // Scribbling does not fill the paper: it drinks the oldest first.
    let sum = 0;
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i];
      if (m.life === Infinity || m.after > 0 || m.red) continue;
      sum += m.points.length;
      if (sum > MOST_POINTS) m.life = Math.min(m.life, this.now - m.born + 0.5);
    }
    this.wave = Math.max(this.wave, Math.min(0.35, speed / 4000));
    this.wet = true;
  }

  private drops(x: number, y: number, n: number, far: number, life: number, small = 1, red = false): void {
    for (let i = 0; i < n; i++) {
      const a = between(this.rng, 0, Math.PI * 2);
      const q = far * (0.35 + 0.75 * this.rng());
      const w = between(this.rng, 1.4, 5.5) * lerp(1.25, 0.6, q / far) * (small + 0.3);
      const [dx, dy] = [Math.cos(a), Math.sin(a)];
      // A drop that flies far lands long.
      this.marks.push({ points: [[x + dx * q, y + dy * q * 0.8, w], [x + dx * (q + w * 2.2), y + dy * (q + w * 2.2) * 0.8, w * 0.35]], after: 0.02, writes: 0.04, born: this.now, life, red });
    }
  }

  /** Ink that bursts where the hand hits, over everything on the paper. */
  private splash(at: Point, far: number): void {
    // A blot is never round: a few that overlap, then drops that let go of it, each a little long.
    for (let i = 0; i < 5; i++) {
      const [a, q] = [i * 1.3 + this.rng(), i ? far * 0.24 : 0];
      this.over.push({ points: [[at.x + Math.cos(a) * q, at.y + Math.sin(a) * q * 0.8, far * (i ? between(this.rng, 0.15, 0.28) : 0.36), this.now]], dry: 0 });
    }
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * Math.PI * 2 + between(this.rng, -0.2, 0.2);
      const q = far * between(this.rng, 0.62, 1.75);
      const w = between(this.rng, 1.5, 5.5) * (far / 46);
      const [dx, dy] = [Math.cos(a), Math.sin(a) * 0.85];
      this.over.push({ points: [[at.x + dx * q, at.y + dy * q, w, this.now], [at.x + dx * (q - w * 2.4), at.y + dy * (q - w * 2.4), w * 0.3, this.now]], dry: 0 });
    }
  }

  /** The first click writes one great sign, the second stamps a red seal, both where the hand is. */
  click(go: 1 | 2, at: Point): void {
    const { half, r, phone } = this.scene;
    const { ink } = this.scene;
    // On the title: the ink splashes over the letters and runs off; the mark itself stands beside them where there is room.
    const [end, free] = [ink.left + ink.width, this.x - r - ink.left - ink.width];
    const full = half * (go === 1 ? 1.4 : 1.24);
    const onTitle = at.x < end + 20;
    this.splash(at, phone ? 26 : 46);
    const fits = onTitle && free > full * 0.6;
    const size = fits ? Math.min(full, free * 0.92) : full;
    const x = fits ? end + free / 2 : clamp(at.x, size * 0.5 + 6, Math.max(size * 0.5 + 7, this.x - r - size * 0.52));
    const y = midAt(this.scene, x) + clamp(at.y - midAt(this.scene, x), -half * 0.1, half * 0.1);
    const life = 4.4;
    const far = size * 0.5 + this.scene.size * 0.6;
    // Beside the title it has the whole column for itself.
    this.clear(x, y, far, fits ? Infinity : far, life - 0.6);
    // One great mark at a time.
    this.drink((m) => m.great === true, 0.5);
    const how = { born: this.now, life, great: true };
    if (go === 1) {
      this.marks.push(...marksOf(sign(this.rng), x, y, size, this.turn, how, 0.05, 1.15).map((m) => ({ ...m, great: true })));
      this.drops(x, y, phone ? 9 : 16, size * 0.62, life - 0.8);
      this.wave = Math.max(this.wave, 0.7);
    } else {
      this.marks.push(...this.seal(x, y, size, how).map((m) => ({ ...m, great: true })));
      this.drops(x, y, phone ? 7 : 12, size * 0.8, life - 0.8, 0.8, true);
      this.wave = 1;
      this.v -= 420;
    }
    this.wet = true;
  }

  /** The third click. False while one is on its way. */
  puff(): boolean {
    if (this.trick >= 0) return false;
    this.trick = 0;
    this.letGo();
    return true;
  }

  /** By itself: a gust, the roll gives a little, and one sign is written anew. */
  breeze(): void {
    if (this.trick >= 0) return;
    this.wave = Math.max(this.wave, 0.85);
    this.v -= this.scene.phone ? 150 : 330;
    const { signs } = this.scene;
    if (!signs.length) return;
    const i = this.next++ % signs.length;
    this.drink((m) => m.home === i, 0.6);
    this.marks.push(...this.small(i, 0.75).map((m) => ({ ...m, home: i })));
    this.wet = true;
  }

  private step3(dt: number): void {
    const { open, r, ink, half } = this.scene;
    const before = this.trick;
    this.trick += dt;
    const t = this.trick;
    const passed = (at: number) => before < at && t >= at;
    if (t < SHUT) {
      const from = open;
      this.x = lerp(from, -r * 3, smoothstep(0, 1, t / SHUT) ** 1.3);
      this.v = 0;
    } else if (t < OPENS) this.x = -r * 3;
    if (passed(0.2)) {
      // Where the title stands on people, the smoke keeps to the paper beside them.
      const beside = open < ink.left + ink.width * 0.8;
      const [w, h] = beside ? [open * 0.9, half * 0.9] : [ink.width * 0.93, ink.height * 0.98];
      const x = beside ? open * 0.5 : ink.left + ink.width / 2;
      const y = ink.top + ink.height * 0.5;
      this.smoke.puff(x, y, w, h, beside ? 22 : 58, 1.9);
      this.smoke.puff(x - w * 0.2, y + h * 0.16, w * 0.7, h * 0.7, beside ? 8 : 20, 1.8, 0.12);
    }
    if (passed(SHUT)) {
      this.marks = [];
      this.wet = true;
    }
    if (passed(OPENS)) {
      this.v = (open + r * 3) * 5.2;
      this.write(0.42);
      this.wave = 1;
    }
    // The roll that shoots open throws the smoke aside.
    if (t > OPENS) this.smoke.sweep(t > OPENS + 0.34 ? Infinity : this.x + r * 1.6, this.scene.mid);
    if (t >= DONE) this.trick = -1;
  }

  /** One step; false when nothing moves any more. */
  step(dt: number): boolean {
    this.now += dt;
    const { open } = this.scene;
    if (this.trick >= 0) this.step3(dt);
    if (this.trick < 0 || this.trick >= OPENS) {
      const n = Math.max(1, Math.ceil(dt / 0.012));
      for (let i = 0; i < n; i++) {
        const h = dt / n;
        const w = Math.PI * 2 * (this.pull === null ? 1.25 : 4.5);
        this.v += (w * w * ((this.pull ?? open) - this.x) - 2 * w * (this.pull === null ? 0.5 : 1) * this.v) * h;
        this.x += this.v * h;
      }
      this.x = Math.min(this.x, open + this.scene.r * 0.6);
      this.wave = Math.max(this.wave, Math.min(0.8, Math.abs(this.v) / 1400));
    }
    this.phase += dt * 5.2;
    this.wave = Math.max(0, this.wave * Math.exp(-dt * 0.95) - 0.035 * dt);
    this.smoke.step(dt);
    const busy = this.marks.some((m) => m.life !== Infinity || this.now < m.born + m.after + m.writes);
    if (busy) this.wet = true;
    this.marks = this.marks.filter((m) => this.now - m.born < m.life);
    this.over = this.over.filter((w) => !isOff(w, this.now));
    const still = Math.abs(this.v) < 1.5 && Math.abs(this.x - (this.pull ?? open)) < 0.3;
    if (still && this.pull === null && this.trick < 0) {
      this.x = open;
      this.v = 0;
    }
    return busy || this.wet || this.over.length > 0 || !still || this.trick >= 0 || this.wave > 0.004 || this.smoke.busy;
  }
}
