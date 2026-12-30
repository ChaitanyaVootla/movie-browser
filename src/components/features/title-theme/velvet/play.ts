/** What the curtain does and what a hand does with it. Seconds and css px of the hero; draws nothing. */
import { between, cutCloth, type Cut } from "./folds";
import { Trail, type Hand, type Stroke } from "./hand";
import { riseAt, UP } from "./rise";
import type { Stage } from "./stage";
import { Sway } from "./sway";

/** Air that pushes the cloth for a moment while it moves from one place to another. */
interface Gust {
  at: number;
  long: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  wide: number;
  tall: number;
  fx: number;
  fz: number;
}
export interface Spot {
  x: number;
  y: number;
  at: number;
  force: number;
}
const FOREVER = 90;
/** The air that smooths the pile takes this long to go down the cloth, and one place feels it over this many px. */
const BREATH = 4.2;
const AIR = 260;
/** The curtain is stroked by itself for this long. */
const OWN = 4.6;
/** The hand pressed on the cloth, the bare hand over it, and the one that strokes it at the start; on a phone it is smaller. */
const PRESSED: Hand = { slow: { r: 22, force: 1 }, quick: { r: 10, force: 0.42 }, until: FOREVER };
const PASSING: Hand = { slow: { r: 14, force: 0.46 }, quick: { r: 8, force: 0.2 }, until: 2.6 };
const UNSEEN: Hand = { slow: { r: 21, force: 0.96 }, quick: { r: 14, force: 0.7 }, until: 6.4 };
const small = (h: Hand): Hand => ({ ...h, slow: { ...h.slow, r: h.slow.r * 0.76 }, quick: { ...h.quick, r: h.quick.r * 0.8 } });
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class Play {
  readonly cut: Cut;
  readonly sway: Sway;
  t = 0;
  /** The next click: 0 a punch, 1 the air behind the cloth, 2 the curtain rises. */
  go = 0;
  strokes: Stroke[] = [];
  hits: Spot[] = [];
  dust: Spot[] = [];
  hand = { x: 0, y: 0, deep: 0 };
  lamp = { x: 0, y: 0, level: 0 };
  /** The breath that smooths the pile: 0 it begins at the top, 1 it has left the hem; below 0 there is none. */
  front = -1;
  /** Interrupted there (px from the top): what it had raised by then stays up. Read and set back by whoever draws. */
  raised = -1;
  /** Nothing is drawn in the pile: the map may be wiped and its clock set back. */
  clean = true;
  epoch = 0;
  rise = riseAt(0);
  risen = -1;
  private gusts: Gust[] = [];
  private aim = { x: 0, y: 0, level: 0 };
  private held = false;
  private speed = { x: 0, y: 0 };
  private grip: { from: number; y: number; at: number } | null = null;
  private readonly trail = new Trail((k) => this.lay(k));
  private readonly unseen = new Trail((k) => this.lay(k));
  private fades = 0;
  private wipeAt = Infinity;
  private own: { at: number; from: number; to: number; y: number; high: number } | null = null;
  private landed = false;
  private busy = false;

  constructor(
    readonly s: Stage,
    private readonly rng: () => number,
    private readonly keep: number,
  ) {
    this.cut = cutCloth(s);
    this.sway = new Sway(this.cut);
    this.lamp.x = this.aim.x = (s.left + s.right) / 2;
    this.lamp.y = this.aim.y = (s.top + s.hem) / 2;
  }

  /** On the cloth (not on the open sky under it). */
  on(x: number, y: number): boolean {
    const { s } = this;
    const edge = s.right + between(this.cut, this.sway.ux, s.right, y) - 6;
    return y > s.top && y < s.hem + s.fringe && x > s.left && x < edge && this.rise.lift < 0.02;
  }
  get open(): boolean {
    return this.risen >= 0;
  }
  /** The piece of pile under the hand, not laid for good yet. */
  get live(): Stroke | null {
    const k = this.trail.live ?? this.unseen.live;
    return k && { ...k, until: this.t - this.epoch + k.until };
  }
  /** How far down the breath has come and how long it takes at one place, in px of the cloth. */
  get air(): [number, number] {
    const { s } = this;
    return [this.front < 0 ? -1e5 : s.top + (s.hem - s.top + AIR) * this.front, AIR];
  }

  /** A door opened somewhere: one soft wave from the sky's side. */
  wave(power = 1): void {
    const { s } = this;
    const [x, y] = [s.right - 10, s.top + (s.hem - s.top) * 0.62];
    this.gusts.push({ at: this.t, long: 0.6, x, y, tx: x - 50, ty: y, wide: 74, tall: (s.hem - s.top) * 0.5, fx: -2500 * power, fz: 2100 * power });
  }
  /** Somebody who is not seen runs a hand over the velvet, slowly, towards the sky. */
  stroke(): void {
    const { s } = this;
    const y = s.rail ? s.top + s.round * 2 + (s.hem - s.top) * 0.12 : Math.max(92, s.logo.top * 0.52);
    const left = Math.max(0, s.left);
    this.own = { at: this.t, from: left + (s.right - left) * 0.12, to: Math.min(s.width, s.right) - (s.rail ? 44 : 96), y, high: s.rail ? 13 : Math.min(44, (s.logo.top - 70) * 0.3) };
  }
  /** A breath in one fold. */
  stir(): void {
    const { s, rng } = this;
    const x = s.left + (s.right - s.left) * (0.15 + 0.85 * rng());
    const y = s.top + (s.hem - s.top) * (0.45 + 0.4 * rng());
    const way = rng() < 0.7 ? -1 : 1;
    this.gusts.push({ at: this.t, long: 0.8 + 0.5 * rng(), x, y, tx: x + way * 60, ty: y + 40, wide: 46, tall: 170, fx: way * (700 + 700 * rng()), fz: 900 + 600 * rng() });
  }

  /** The bare hand moves over the cloth: the light follows it and the pile answers with a thin trail. */
  hover(x: number, y: number, vx: number, vy: number): boolean {
    const here = this.on(x, y);
    this.aim = here ? { x, y, level: 1 } : { ...this.aim, level: 0 };
    if (!here || this.held) {
      if (!this.held) this.trail.lift();
      return here || this.lamp.level > 0.01;
    }
    // One hand at a time, and none against the air that is just raising the pile.
    if (!this.own && this.front < 0) this.draw(x, y, Math.hypot(vx, vy), PASSING);
    return true;
  }
  press(x: number, y: number): boolean {
    if (!this.on(x, y)) return false;
    this.held = true;
    this.grip = null;
    this.yield();
    this.trail.lift();
    this.draw(x, y, 0, PRESSED);
    this.hand = { x, y, deep: this.hand.deep };
    this.aim = { x, y, level: 1 };
    this.speed = { x: 0, y: 0 };
    return true;
  }
  drag(x: number, y: number, vx: number, vy: number): void {
    if (!this.held) return;
    this.speed = { x: vx, y: vy };
    this.hand.x = x;
    this.hand.y = y;
    this.aim = { x, y, level: 1 };
    // Pulled sideways hard the hand takes hold of the fold instead of only stroking it.
    if (!this.grip && Math.abs(vx) > 1150 && Math.abs(vx) > Math.abs(vy) * 1.5 && this.on(x, y)) this.grip = { from: x - between(this.cut, this.sway.ux, x, y), y, at: this.t };
    if (this.on(x, y)) this.draw(x, y, Math.hypot(vx, vy), PRESSED);
    else this.trail.lift();
  }
  release(): void {
    this.held = false;
    this.grip = null;
    this.trail.lift();
  }
  /** The unseen hand leaves the cloth to the one that is there. */
  private yield(): void {
    this.unseen.lift();
    this.own = null;
  }

  click(x: number, y: number): boolean {
    if (this.open || !this.on(x, y)) return false;
    const go = this.go;
    this.go = (go + 1) % 3;
    if (go === 0) this.punch(x, y);
    else if (go === 1) this.behind(x, y);
    else this.risen = 0;
    return true;
  }
  private punch(x: number, y: number): void {
    this.hits = [...this.hits.slice(-2), { x, y, at: this.t, force: 1 }];
    this.dust = [...this.dust.slice(-2), { x, y, at: this.t, force: 1 }];
    this.gusts.push({ at: this.t, long: 0.16, x, y, tx: x, ty: y, wide: 60, tall: 80, fx: 0, fz: -9500 });
    // The fist lays the pile outwards.
    const u = x - between(this.cut, this.sway.ux, x, y);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283 + this.rng() * 0.4;
      const [c, d] = [Math.cos(a), Math.sin(a)];
      const [q, r] = [{ ax: c, ay: d, bx: c, by: d, until: 5 + i * 0.12 }, 12 + this.rng() * 3];
      const [near, mid, far] = [1, 20, 38 + this.rng() * 10].map((l) => ({ x: u + c * l, y: y + d * l }));
      this.lay({ ...q, x0: near.x, y0: near.y, x1: mid.x, y1: mid.y, r0: 7, r1: r, f0: 0.24, f1: 0.46, along: i * 90 });
      this.lay({ ...q, x0: mid.x, y0: mid.y, x1: far.x, y1: far.y, r0: r, r1: r * 0.7, f0: 0.46, f1: 0, along: i * 90 + 19 });
    }
  }
  /** Someone goes along behind the cloth, out to the sky, and the edge flies open after him. */
  private behind(x: number, y: number): void {
    const { s } = this;
    const mid = Math.max(y, s.top + (s.hem - s.top) * 0.42);
    const far = Math.min(s.right, s.width) + 10;
    const long = clamp((far - x) / 430, 0.55, 1.5);
    this.hits = [...this.hits.slice(-2), { x, y, at: this.t, force: 0.35 }];
    this.gusts.push({ at: this.t, long, x: x - 10, y: mid, tx: far, ty: mid + 20, wide: 52, tall: 130, fx: 1900, fz: 6200 });
    this.gusts.push({ at: this.t + long * 0.86, long: 0.42, x: far - 14, y: s.top + (s.hem - s.top) * 0.8, tx: far + 30, ty: s.hem, wide: 70, tall: (s.hem - s.top) * 0.45, fx: s.rail ? 1500 : 3000, fz: 2200 });
  }

  private lay(k: Stroke): void {
    this.strokes.push({ ...k, until: this.t - this.epoch + k.until });
    this.clean = false;
    if (k.until >= FOREVER) {
      if (this.front >= 0) this.raised = Math.max(0, this.air[0] - this.s.top);
      this.front = -1;
      this.wipeAt = this.t + this.keep * (0.92 + 0.16 * this.rng());
    } else this.fades = Math.max(this.fades, this.t + k.until);
  }
  /** The next point of a stroke, where the cloth hangs at rest. */
  private draw(x: number, y: number, pace: number, hand: Hand): void {
    this.trail.go(x - between(this.cut, this.sway.ux, x, y), y, pace, this.s.phone ? small(hand) : hand);
  }

  step(dt: number): void {
    const { sway } = this;
    this.t += dt;
    const { t } = this;
    for (const g of this.gusts) {
      const p = (t - g.at) / g.long;
      if (p < 0 || p > 1) continue;
      const w = Math.sin(p * Math.PI);
      sway.push(g.x + (g.tx - g.x) * p, g.y + (g.ty - g.y) * p, g.wide, g.tall, g.fx * w, g.fz * w);
    }
    this.gusts = this.gusts.filter((g) => t < g.at + g.long);
    this.hits = this.hits.filter((h) => t < h.at + 2.6);
    this.dust = this.dust.filter((d) => t < d.at + 3.2);
    this.feel(dt);
    this.smooth(dt);
    this.ownStroke();
    if (this.risen >= 0) this.raise(dt);
    const soft = 1 - Math.exp(-dt * 7);
    this.lamp.x += (this.aim.x - this.lamp.x) * soft;
    this.lamp.y += (this.aim.y - this.lamp.y) * soft;
    this.lamp.level += (this.aim.level - this.lamp.level) * (1 - Math.exp(-dt * 3.2));
    const moved = sway.step(dt);
    const off = Math.hypot(this.aim.x - this.lamp.x, this.aim.y - this.lamp.y) * (this.lamp.level > 0.02 ? 1 : 0) + Math.abs(this.aim.level - this.lamp.level) * 60;
    this.busy = moved > 1.1 || off > 1 || this.hand.deep > 0.02;
  }
  /** The hand on the cloth: it gives, goes along a little, and a hard pull takes the whole fold. */
  private feel(dt: number): void {
    const { hand, sway, speed } = this;
    hand.deep += ((this.held ? 1 : this.own ? 0.55 : 0) - hand.deep) * (1 - Math.exp(-dt * (this.held ? 11 : 6)));
    speed.x *= Math.exp(-dt * 9);
    speed.y *= Math.exp(-dt * 9);
    if (!this.held) return;
    if (this.grip) {
      const pull = hand.x - this.grip.from;
      const goal = 92 * Math.tanh(pull / 92);
      sway.each(hand.x, hand.y, 40, 130, (k, near) => {
        sway.fx[k] += (900 * (goal - sway.ux[k]) - 26 * sway.vx[k]) * near;
        sway.fz[k] += 900 * near;
      });
      return;
    }
    const go = clamp(speed.x * 0.4, -230, 230);
    sway.each(hand.x, hand.y, 40, 90, (k, near) => {
      sway.fx[k] += (go - sway.vx[k]) * 26 * near;
      sway.fz[k] -= 2100 * near;
    });
  }
  /** After a while a slow breath of air runs down the folds and the pile stands up again. */
  private smooth(dt: number): void {
    const { s, sway, t } = this;
    if (this.front < 0) {
      if (t >= this.wipeAt && !this.held && !this.open) {
        this.front = 0;
        this.wipeAt = Infinity;
      } else if (!this.clean && this.wipeAt === Infinity && t > this.fades) this.wipe();
      return;
    }
    this.front += dt / BREATH;
    const y = this.air[0];
    if (y < s.hem + 30) sway.push((s.left + s.right) / 2, y, 4000, 46, 90 * Math.sin(t * 5), 620);
    if (this.front > 1) this.wipe();
  }
  private wipe(): void {
    this.front = -1;
    this.clean = true;
    this.epoch = this.t;
    this.wipeAt = Infinity;
  }
  private ownStroke(): void {
    const { own, s } = this;
    if (!own) return;
    const p = clamp((this.t - own.at) / OWN, 0, 1);
    // A hand sets out gently, lingers a little on its way, and slows down again.
    const u = p * p * (3 - 2 * p) + Math.sin(p * 12.566) * 0.018;
    const x = own.from + (own.to - own.from) * u;
    const y = own.y + Math.sin(u * 7.4 + 0.5) * own.high * (1 - 0.3 * u);
    const before = this.hand.x;
    const at = x + between(this.cut, this.sway.ux, x, y);
    this.unseen.go(x, y, (Math.PI * 0.5 * Math.sin(p * Math.PI) * (own.to - own.from)) / OWN, s.phone ? small(UNSEEN) : UNSEEN);
    [this.hand.x, this.hand.y] = [at, y];
    // The cloth gives a little under it and goes along.
    if (Math.abs(at - before) < 40) this.sway.push(at, y, 40, 90, 260, -700);
    if (p >= 1) this.yield();
  }
  private raise(dt: number): void {
    const { s } = this;
    this.risen += dt;
    this.rise = riseAt(this.risen);
    this.release();
    if (this.risen >= UP.floor && !this.landed) {
      this.landed = true;
      const wide = s.right - s.left;
      for (let i = 0; i < 5; i++) {
        const x = s.left + wide * (0.12 + 0.2 * i);
        this.gusts.push({ at: this.t, long: 0.22, x, y: s.hem, tx: x, ty: s.hem - 60, wide: 46, tall: 150, fx: (i % 2 ? 1 : -1) * 2600, fz: 4200 * (0.6 + 0.5 * this.rng()) });
      }
      for (const f of [0.2, 0.52, 0.84]) this.dust.push({ x: Math.max(10, s.left) + wide * f, y: s.hem - 8, at: this.t, force: 1.6 });
    }
    if (this.risen >= UP.end) {
      this.risen = -1;
      this.landed = false;
      this.rise = riseAt(0);
    }
  }

  /** Something moves that is worth a frame. */
  get lively(): boolean {
    return this.busy || this.held || this.gusts.length > 0 || this.hits.length > 0 || this.dust.length > 0 || this.front >= 0 || this.open || this.own !== null || this.t < this.fades + 0.1 || this.strokes.length > 0;
  }
  /** Seconds until the breath that smooths the pile. */
  get next(): number {
    return this.wipeAt - this.t;
  }
}
