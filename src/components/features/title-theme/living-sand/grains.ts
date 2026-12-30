/**
 * The sand the title is made of. Every grain has a home in a letter; the letters are only as whole as their grains are at home.
 * They leave (hand, wind, blow), fall on the dune and heap it up, and flow back, the lowest first. Nothing is lost.
 */
import { clamp, type Rng } from "../kit";

export const HOME = 0;
export const FLY = 1;
export const LIE = 2;
export const BACK = 3;
export const STORM = 4;
/** An extra grain that is not there. */
export const NONE = 5;

/** Css px a column of the dune. */
export const COLUMN = 4;
const PER_CELL = 5;
const EXTRAS = 9000;
/** More even numbers 0..1 out of a grain's one. */
export const other = (seed: number, k: number) => (seed * k) % 1;
const FALL = 620;

export interface Ground {
  width: number;
  height: number;
  /** Css px from the top: the dune's crest at rest. */
  crest(x: number): number;
}
export interface Letters { left: number; top: number; width: number; height: number; cell: number; inside(x: number, y: number): boolean }
export interface Whirl { x: number; low: number; tall: number; wide: number; sway: number }
/** The whirl leans and bends: css px aside at height `h` 0..1, and how wide it is there. The picture asks the same. */
export const leanOf = (w: Whirl, h: number, t: number) => w.sway * (Math.sin(t * 1.5 + h * 3.4) * h + 0.55 * Math.sin(t * 0.8) * (0.25 + h));
export const wideOf = (w: Whirl, h: number) => w.wide * (0.13 + 0.34 * h + 0.53 * h ** 3);
/** The sand goes up in arms wound round the whirl: how many, how fast they turn, how much they are wound. */
export const [ARMS, SPIN, WOUND] = [3, 4.2, 6.5] as const;
/** An orbit is seen from a little above, and it is tilted. */
export const [ABOVE, TILT] = [0.2, 0.17] as const;

export class Grains {
  readonly cols: number;
  readonly rows: number;
  /** Letter grains first, then the extras. */
  readonly own: number;
  readonly all: number;
  readonly homeX: Float32Array;
  readonly homeY: Float32Array;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  readonly state: Uint8Array;
  readonly seed: Float32Array;
  /** -1 behind .. 1 in front, only in the storm. */
  readonly deep: Float32Array;
  /** 0..1, only in the storm: it comes and goes at the ends of its way. */
  readonly fade: Float32Array;
  /** 0..255 a cell: how much of the letter is there. */
  readonly mass: Uint8Array;
  /** Css px the dune is higher (or lower) than at rest. */
  readonly pile: Float32Array;
  /** Css px a wave lifts the dune now. */
  readonly swell: Float32Array;
  readonly wind = { x: 0, y: 0 };
  /** The mass changed since the last look. */
  changed = true;
  private readonly wait: Float32Array;
  private readonly due: Float32Array;
  private readonly age: Float32Array;
  private readonly cellOf: Uint32Array;
  private readonly left: Uint8Array;
  private readonly full: Uint8Array;
  private readonly beside: [number, number[]][] = [];
  private next = 0;
  clock = 0;
  private whirl: Whirl | null = null;

  constructor(private readonly letters: Letters, private readonly ground: Ground, private readonly rng: Rng) {
    const { cell } = letters;
    this.cols = Math.ceil(letters.width / cell) + 2;
    this.rows = Math.ceil(letters.height / cell) + 2;
    const cells = this.cols * this.rows;
    this.left = new Uint8Array(cells);
    this.full = new Uint8Array(cells);
    this.mass = new Uint8Array(cells).fill(255);
    const homes: [number, number, number][] = [];
    for (let c = 0; c < cells; c++) {
      for (let k = 0; k < PER_CELL; k++) {
        const x = letters.left + ((c % this.cols) - 1 + (k % 2) * 0.5 + rng() * 0.5) * cell;
        const y = letters.top + (Math.floor(c / this.cols) - 1 + ((k >> 1) % 2) * 0.5 + rng() * 0.5) * cell;
        if (!letters.inside(x, y)) continue;
        homes.push([x, y, c]);
        this.full[c]++;
      }
    }
    this.left.set(this.full);
    this.own = homes.length;
    this.all = this.own + EXTRAS;
    const floats = () => new Float32Array(this.all);
    [this.homeX, this.homeY, this.x, this.y, this.vx, this.vy, this.seed, this.deep, this.fade, this.wait, this.due, this.age] = [floats(), floats(), floats(), floats(), floats(), floats(), floats(), floats(), floats(), floats(), floats(), floats()];
    this.state = new Uint8Array(this.all).fill(NONE);
    this.cellOf = new Uint32Array(this.own);
    homes.forEach(([x, y, c], i) => {
      this.homeX[i] = this.x[i] = x;
      this.homeY[i] = this.y[i] = y;
      this.cellOf[i] = c;
      this.state[i] = HOME;
    });
    for (let i = 0; i < this.all; i++) this.seed[i] = rng();
    this.pile = new Float32Array(Math.ceil(ground.width / COLUMN) + 2);
    this.swell = new Float32Array(this.pile.length);
    // An empty cell at the rim goes with the letter beside it.
    for (let c = 0; c < cells; c++) {
      if (this.full[c]) continue;
      const near = [-1, 1, -this.cols, this.cols, -this.cols - 1, 1 - this.cols, this.cols - 1, this.cols + 1].map((d) => c + d).filter((k) => k >= 0 && k < cells && this.full[k]);
      if (near.length) this.beside.push([c, near]);
    }
  }

  /** Every letter grain at home with a delay from `pick` (below 0 = stays) leaves then, as `push` says. */
  release(pick: (x: number, y: number, seed: number) => number, push?: (i: number) => readonly [number, number]): void {
    for (let i = 0; i < this.own; i++) {
      if (this.state[i] !== HOME || this.due[i] > 0) continue;
      const delay = pick(this.homeX[i], this.homeY[i], this.seed[i]);
      if (delay < 0) continue;
      this.due[i] = delay + 0.0001;
      const v = push?.(i);
      this.vx[i] = v?.[0] ?? 0;
      this.vy[i] = v?.[1] ?? 0;
    }
  }

  /** Extra grains, thrown up; they fall and are the dune again. */
  throw(n: number, x: number, y: number, wide: number, speed: number, angle: number, spread: number): void {
    const { rng } = this;
    for (let k = 0; k < n; k++) {
      const i = this.own + this.next;
      this.next = (this.next + 1) % EXTRAS;
      const a = angle + (rng() + rng() - 1) * spread;
      const v = speed * (0.15 + rng() * rng() * 1.1);
      this.x[i] = x + (rng() + rng() - 1) * wide;
      this.y[i] = y + (rng() - 0.5) * wide * 0.3;
      this.vx[i] = Math.cos(a) * v;
      this.vy[i] = Math.sin(a) * v;
      this.age[i] = 0;
      this.state[i] = FLY;
    }
  }

  /** All sand turns round `whirl`; grains begin after `pick` and leave it after `until`. */
  storm(whirl: Whirl, pick: (i: number) => number, until: (i: number) => number, extras: number): void {
    this.whirl = whirl;
    for (let i = 0; i < this.own + extras; i++) {
      const extra = i >= this.own;
      if (extra) {
        this.x[i] = whirl.x + (this.rng() + this.rng() - 1) * whirl.wide;
        this.y[i] = this.ground.crest(this.x[i]) + 6 * this.rng();
        this.vx[i] = this.vy[i] = 0;
      } else if (this.state[i] === LIE) this.heap(this.x[i], -1);
      if (extra || this.state[i] !== HOME) this.state[i] = STORM;
      this.due[i] = pick(i) + 0.0001;
      this.wait[i] = until(i);
      this.age[i] = 0;
    }
  }

  private heap(x: number, much: number): void {
    const c = clamp(Math.round(x / COLUMN), 0, this.pile.length - 1);
    this.pile[c] += much * 0.2;
  }

  private leave(i: number, to: number): void {
    const c = this.cellOf[i];
    this.left[c]--;
    this.state[i] = to;
    this.age[i] = 0;
    this.changed = true;
    const v = (this.homeY[i] - this.letters.top) / Math.max(1, this.letters.height);
    // The lowest come back first: it stands up.
    if (to === FLY) this.wait[i] = 0.55 + 0.95 * (1 - v) + 0.45 * this.rng();
  }

  /** True while anything moves. */
  step(dt: number): boolean {
    this.clock += dt;
    const { ground, wind, whirl, clock, x, y, vx, vy, state, seed, age, due } = this;
    let busy = false;
    const fade = Math.exp(-dt * 1.5);
    wind.x *= fade;
    wind.y *= fade;
    const strong = Math.min(1, Math.hypot(wind.x, wind.y) / 300);
    for (let i = 0; i < this.all; i++) {
      const s = state[i];
      if (s === NONE) continue;
      if (due[i] > 0) {
        busy = true;
        due[i] -= dt;
        if (due[i] > 0) { if (s === HOME) continue; }
        else if (s === HOME) this.leave(i, this.wait[i] > 0 && whirl ? STORM : FLY);
      }
      if (state[i] === HOME) continue;
      busy = true;
      age[i] += dt;
      const r = seed[i];
      if (state[i] === FLY) {
        const drag = 1 - Math.exp(-dt * (0.7 + 3.2 * r * r));
        const wave = Math.sin(y[i] * 0.045 + r * 5 + clock * 6) + Math.sin(x[i] * 0.021 - clock * 4 + r * 3);
        vx[i] += (wind.x - vx[i]) * drag;
        vy[i] += (wind.y + wave * 70 * strong - vy[i]) * drag + FALL * dt * (1 - 0.45 * r * strong);
        x[i] += vx[i] * dt;
        y[i] += vy[i] * dt;
        const c = clamp(Math.round(x[i] / COLUMN), 0, this.pile.length - 1);
        const low = Math.min(ground.crest(x[i]) - this.pile[c] - this.swell[c] + 15 * r * r, ground.height + 8);
        if (y[i] >= low && vy[i] > 0) {
          y[i] = low;
          if (i >= this.own) {
            state[i] = age[i] > 0.12 ? NONE : FLY;
            continue;
          }
          state[i] = LIE;
          this.heap(x[i], 1);
        }
      } else if (state[i] === LIE) {
        this.wait[i] -= dt;
        if (this.wait[i] <= 0) {
          state[i] = BACK;
          age[i] = 0;
          this.heap(x[i], -1);
          vx[i] = (r - 0.5) * 60;
          vy[i] = -20;
        }
      } else if (state[i] === BACK) {
        const [dx, dy] = [this.homeX[i] - x[i], this.homeY[i] - y[i]];
        const far = Math.hypot(dx, dy);
        const pull = Math.min(700, far * (2.2 + age[i] * 9)) / Math.max(far, 0.01);
        const turn = Math.sin(age[i] * 7 + r * 6.3) * 0.45 * Math.min(1, far / 40);
        const k = 1 - Math.exp(-dt * 9);
        vx[i] += (dx * pull - dy * pull * turn - vx[i]) * k;
        vy[i] += (dy * pull + dx * pull * turn - vy[i]) * k;
        x[i] += vx[i] * dt;
        y[i] += vy[i] * dt;
        if (far < 3.5 || age[i] > 2.4) {
          state[i] = HOME;
          this.left[this.cellOf[i]]++;
          this.changed = true;
        }
      } else if (whirl) {
        // Round and up on a tilted way of its own; wide above, narrow at the foot.
        const grow = Math.min(1, age[i] * 1.4);
        const h = (other(r, 977.1) + clock * (0.1 + 0.14 * other(r, 61.3))) % 1;
        const arm = Math.floor(other(r, 5471.3) * ARMS);
        const loose = other(r, 433.1) < 0.3 ? 3.1 : 0.42;
        const a = (arm * 6.2832) / ARMS + (other(r, 211.9) + other(r, 97.3) - 1) * loose + clock * SPIN - h * WOUND;
        const wide = wideOf(whirl, h) * (0.72 + 0.24 * other(r, 313.7) + 0.7 * other(r, 313.7) ** 9 + 0.13 * Math.sin(h * 11 + arm * 2.1 - clock * 2.3));
        const [across, near] = [Math.cos(a) * wide, Math.sin(a) * wide];
        const tx = whirl.x + leanOf(whirl, h, clock) + across;
        const ty = whirl.low - h * whirl.tall * grow + near * ABOVE + across * TILT;
        // At the end of its way up it begins below again.
        if (h < 0.03 && age[i] > 0.4) [x[i], y[i]] = [tx, ty];
        const k = 1 - Math.exp(-dt * (2 + 9 * grow));
        const [ox, oy] = [x[i], y[i]];
        x[i] += (tx - ox) * k;
        y[i] += (ty - oy) * k;
        vx[i] = (x[i] - ox) / Math.max(dt, 0.004);
        vy[i] = (y[i] - oy) / Math.max(dt, 0.004);
        this.deep[i] = Math.sin(a) * grow;
        this.fade[i] = Math.min(1, h * 12, (1 - h) * 7);
        if (age[i] > this.wait[i]) {
          this.deep[i] = 0;
          state[i] = i < this.own ? BACK : FLY;
          age[i] = 0;
          if (i < this.own) this.wait[i] = 0;
          else [vx[i], vy[i]] = [vx[i] * 0.3, 0];
        }
      }
    }
    return this.settle(dt, busy ? 0.55 : 3.2) || busy;
  }

  /** The heap runs apart where it is too steep; what is left of it goes back into the dune. */
  private settle(dt: number, sink: number): boolean {
    const { pile } = this;
    const most = COLUMN * 0.62;
    let moving = false;
    for (let round = 0; round < 3; round++) {
      for (let c = 1; c < pile.length; c++) {
        const over = pile[c] - pile[c - 1];
        const run = Math.abs(over) > most ? (over - Math.sign(over) * most) * 0.45 : 0;
        pile[c] -= run;
        pile[c - 1] += run;
      }
    }
    for (let c = 0; c < pile.length; c++) {
      const before = c ? pile[c - 1] : pile[c];
      const after = c + 1 < pile.length ? pile[c + 1] : pile[c];
      pile[c] += ((before + after) / 2 - pile[c]) * 0.25;
      pile[c] *= Math.exp(-dt * sink);
      if (Math.abs(pile[c]) > 0.04) moving = true;
      else pile[c] = 0;
    }
    return moving;
  }

  /** The mass as the picture needs it, with the rims. */
  look(): Uint8Array {
    this.changed = false;
    for (let c = 0; c < this.mass.length; c++) if (this.full[c]) this.mass[c] = Math.round((255 * this.left[c]) / this.full[c]);
    for (const [c, near] of this.beside) this.mass[c] = Math.round(near.reduce((sum, k) => sum + this.mass[k], 0) / near.length);
    return this.mass;
  }
}
