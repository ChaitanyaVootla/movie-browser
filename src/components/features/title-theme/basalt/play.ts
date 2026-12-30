/** Pure: what happens on the coast: what a hand does to it, what it does by itself, and how the letters ride on it. */
import { between, clamp, type Rng } from "../kit";
import type { Cell } from "./cells";
import { Field, FOOT, HAND, LOWER, SETTLE, SINK, SQUEEZE, STRIKE, SURGE, SWELL } from "./field";
import { ABYSS, lightAt, project, stairAt, type Shore } from "./layout";
import type { Part } from "./letters";
import { hash } from "./noise";
import type { BasaltParams } from "./params";
import { Spray } from "./spray";

/** What stands above a letter's foot is carried by these. */
interface Rider {
  left: number[];
  right: number[];
  width: number;
  /** Parts below it, for what does not stand itself. */
  on: number[];
}

export class Play {
  readonly field: Field;
  readonly spray: Spray;
  readonly rides: Float32Array;
  readonly hand = { x: 0, z: 0, much: 0, wide: 105 };
  time = 0;
  /** Which click comes next: 0 blow, 1 crown, 2 throne. */
  go = 0;
  private readonly riders: Rider[];
  /** Wider columns are heavier: everything reaches further with them. */
  private readonly grow: number;
  private foot: { x: number; z: number; i: number } | null = null;
  private held: { x: number; z: number } | null = null;
  private path: { x: number; z: number } | null = null;
  private waved = false;
  private next: number;
  /** Until when a great thing goes on: another blow is only a blow then. */
  private until = 0;
  private readonly jobs: { at: number; run: () => void }[] = [];

  constructor(readonly shore: Shore, cells: readonly Cell[], parts: readonly Part[], private readonly params: BasaltParams, private readonly rng: Rng) {
    this.field = new Field(shore, cells);
    this.spray = new Spray(rng);
    this.next = params.first;
    this.grow = shore.size / 45;
    this.rides = new Float32Array(parts.length * 2);
    const l0 = shore.logo.left - shore.cam.cx;
    const k = shore.logo.width / 500;
    const under = cells.map((c, i) => ({ c, i })).filter(({ c, i }) => this.field.give[i] < 0.5 && Math.abs(c.z) < shore.size * 0.62);
    const below = (a: number, b: number) =>
      under.filter(({ c }) => c.corners.some(([x]) => x > a && x < b) || (Math.min(...c.corners.map(([x]) => x)) < a && Math.max(...c.corners.map(([x]) => x)) > b)).map(({ i }) => i);
    this.riders = parts.map((p) => {
      const [a, b] = [l0 + p.left * k, l0 + p.right * k];
      const on = p.stands ? [] : parts.flatMap((q, j) => (q.stands && q.right > p.left && q.left < p.right ? [j] : []));
      return { left: below(a, (a + b) / 2), right: below((a + b) / 2, b), width: b - a, on };
    });
  }

  private later(after: number, run: () => void): void {
    this.jobs.push({ at: this.time + after, run });
  }
  private far(i: number, x: number, z: number): number {
    const c = this.field.cells[i];
    return Math.hypot(c.x - x, c.z - z);
  }

  /** The column under a point of the screen (units), nearest first; -1 for none. */
  columnAt(sx: number, sy: number): number {
    const { cells } = this.field;
    const { cam } = this.shore;
    for (let i = 0; i < cells.length; i++) {
      const { corners, x, z } = cells[i];
      const w = cam.focal / Math.max(40, cam.focal - z);
      if (Math.abs(cam.cx + x * w - sx) > this.shore.size * 1.6 * w) continue;
      const h = this.field.top(i);
      let upper = Infinity;
      for (let k = 0; k < corners.length; k++) {
        const a = project(cam, corners[k][0], h, corners[k][1]);
        const e = corners[(k + 1) % corners.length];
        const b = project(cam, e[0], h, e[1]);
        if (sx < Math.min(a.x, b.x) || sx > Math.max(a.x, b.x)) continue;
        upper = Math.min(upper, a.y + ((b.y - a.y) * (sx - a.x)) / (b.x - a.x || 1));
      }
      if (sy >= upper) return i;
    }
    return -1;
  }
  /** Whether a hand there is on stone one can see. On a phone words lie over nearly all of it: there any stone counts. */
  over(sx: number, sy: number): boolean {
    const i = this.columnAt(sx, sy);
    return i >= 0 && this.field.cells[i].z > -250 && (this.shore.kind === "phone" || lightAt(this.shore, sx, sy) > 0.3);
  }

  point(sx: number, sy: number): boolean {
    const i = this.columnAt(sx, sy);
    if (i < 0) {
      this.foot = null;
      return false;
    }
    const { cam } = this.shore;
    const c = this.field.cells[i];
    const h = Math.max(this.field.top(i), -200);
    const w = clamp((sy - cam.horizon) / (cam.height - h), 0.5, 2.5);
    this.foot = { x: (sx - cam.cx) / (cam.focal / (cam.focal - c.z)), z: clamp(cam.focal * (1 - 1 / w), c.z - this.shore.size, c.z + this.shore.size), i };
    return true;
  }
  leave(): void {
    this.foot = null;
  }
  press(sx: number, sy: number): boolean {
    if (!this.over(sx, sy) || !this.point(sx, sy) || !this.foot) return false;
    this.held = this.path = { x: this.foot.x, z: this.foot.z };
    return true;
  }
  drag(sx: number, sy: number): void {
    if (this.held && this.point(sx, sy) && this.foot) this.held = { x: this.foot.x, z: this.foot.z };
  }
  release(): void {
    this.held = this.path = null;
  }

  click(sx: number, sy: number): boolean {
    if (!this.over(sx, sy)) return false;
    const i = this.columnAt(sx, sy);
    if (this.time < this.until) {
      // In the middle of something great it is only one more blow.
      this.blow(i, 0.45);
      return true;
    }
    [() => this.blow(i, 1), () => this.crown(i), () => this.throne(i)][this.go]();
    this.go = (this.go + 1) % 3;
    return true;
  }

  /** One column struck down; the blow runs outward through the others in a ring. */
  blow(i: number, much: number): void {
    const f = this.field;
    const g = this.grow;
    const { x, z } = f.cells[i];
    f.plan(i, [[0, -215 * much * g, STRIKE], [1.25, 0, SETTLE]]);
    for (let j = 0; j < f.n; j++) {
      const d = this.far(j, x, z);
      if (j === i || d > (470 * much + 60) * g) continue;
      const deep = 128 * much * g * Math.exp(-d / (135 * g)) * between(this.rng, 0.55, 1.3);
      const at = 0.17 + d / (400 * g);
      f.plan(j, [[at - 0.14, 9 * g + deep * 0.2, SQUEEZE], [at + 0.06, -deep - 5, HAND], [at + 0.4 + d / 900 + this.rng() * 0.25, 0, SETTLE]]);
    }
    this.busyFor(1.9, 0.5);
  }

  /** The struck one stays down, and what it pressed away comes up round it, one after another, pouring. */
  crown(i: number): void {
    const f = this.field;
    const g = this.grow;
    const { x, z } = f.cells[i];
    f.plan(i, [[0, -300, STRIKE], [4.2, 0, SETTLE]]);
    const near = (from: number, to: number) => f.cells.flatMap((c, j) => (j !== i && f.most[j] > 26 && Math.hypot(c.x - x, (c.z - z) * 0.9) > from && Math.hypot(c.x - x, (c.z - z) * 0.9) < to ? [j] : []));
    let ring = near(30, 125 * g);
    if (ring.length < 6) ring = near(30, 330 * g).sort((a, b) => this.far(a, x, z) - this.far(b, x, z)).slice(0, 12);
    const start = this.rng() * Math.PI * 2;
    const way = this.rng() < 0.5 ? 1 : -1;
    const turn = (j: number) => (((Math.atan2(f.cells[j].z - z, f.cells[j].x - x) * way + start) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    ring.sort((a, b) => turn(a) - turn(b));
    ring.forEach((j, k) => {
      const d = this.far(j, x, z);
      const up = Math.min(f.most[j], (d < 75 * g ? 118 : 66) * g * between(this.rng, 0.75, 1.25));
      const at = 0.34 + k * (1.25 / ring.length);
      f.plan(j, [[at, up, SURGE], [2.9 + this.rng() * 0.9, 0, LOWER]]);
      this.later(at + 0.1, () => {
        f.run(j, 0.9, 1.4);
        const c = f.cells[j];
        this.spray.burst(c, f.top(j) - up * 0.3, 0.32);
      });
    });
    const inRing = new Set(ring);
    for (let j = 0; j < f.n; j++) {
      const d = this.far(j, x, z);
      if (j === i || inRing.has(j) || d > 330 * g) continue;
      f.plan(j, [[0.2 + d / 420, -52 * g * Math.exp(-d / (150 * g)) * between(this.rng, 0.6, 1.3), HAND], [1.5 + d / 420, 0, SETTLE]]);
    }
    this.busyFor(4.4, 2);
  }

  /** Everything sinks but what carries the title. A breath. Then it all comes back as one staircase. */
  throne(i: number): void {
    const f = this.field;
    const { x, z } = f.cells[i];
    let gone = 0;
    for (let j = 0; j < f.n; j++) if (f.give[j] > 0.5) gone = Math.max(gone, this.far(j, x, z) / 1300);
    const back = gone + 1.35 + 0.62;
    const s = this.shore;
    let last = 0;
    for (let j = 0; j < f.n; j++) {
      if (f.give[j] < 0.5) {
        f.plan(j, [[0.3, -4, SETTLE], [back + 1.2, 4, SETTLE], [back + 6.4, 0, SETTLE]]);
        continue;
      }
      const c = f.cells[j];
      const r = hash(j, 21, 7);
      const stair = Math.min(stairAt(s, c.x, c.z, r) - f.rest[j], f.most[j]);
      // The lowest steps first, the seat behind the title last.
      const rank = clamp((stairAt(s, c.x, c.z, 0.5) + 170) / 380, 0, 1);
      const up = back + rank * 1.05 + r * 0.12;
      const down = back + 5.2 + (1 - rank) * 0.5 + r * 0.7;
      f.plan(j, [[this.far(j, x, z) / 1300 + r * 0.1, -ABYSS, SINK], [up, stair, SURGE], [down, 0, LOWER]]);
      last = Math.max(last, down);
      this.later(up + 0.62 + r * 0.3, () => f.run(j, 0.55 + 0.45 * r, 1.5 + rank));
    }
    this.busyFor(last + 0.6, last - 1.2);
  }

  /** A slow wave from the still's side to the title: a hand's breadth up, and down again. */
  wave(): void {
    const f = this.field;
    const from = this.shore.logo.left + this.shore.logo.width - this.shore.cam.cx + 330;
    for (let j = 0; j < f.n; j++) {
      const c = f.cells[j];
      const at = Math.abs(from - c.x) / 300 + hash(j, 22, 7) * 0.12 + Math.max(0, -c.z) * 0.0006;
      f.plan(j, [[at, 13 + 6 * hash(j, 23, 7), SWELL], [at + 0.46, 0, SETTLE]]);
      if (hash(j, 24, 7) > 0.8) this.later(at + 0.5, () => f.run(j, 0.35, 0.5));
    }
  }

  /** One column by itself, somewhere one sees it. */
  single(): void {
    const f = this.field;
    const { rng } = this;
    for (let tries = 0; tries < 60; tries++) {
      const j = Math.floor(rng() * f.n);
      const c = f.cells[j];
      if (f.give[j] < 0.5 || c.z < -200) continue;
      const p = project(this.shore.cam, c.x, f.top(j), c.z);
      if (p.x < 30 || p.x > this.shore.width - 30 || p.y > this.shore.height - 60 || lightAt(this.shore, p.x, p.y) < 0.75) continue;
      const stay = between(rng, 1.6, 3.2);
      if (f.most[j] > 30 && rng() < 0.5) {
        f.plan(j, [[0, between(rng, 20, 30), SETTLE], [stay, 0, FOOT]]);
        this.later(0.5, () => f.run(j, 0.4, 0.9));
      } else f.plan(j, [[0, -between(rng, 34, 70), FOOT], [stay, 0, SETTLE]]);
      const [a] = c.corners;
      for (let k = 0; k < 3; k++) this.later(stay + 0.7 + k * between(rng, 0.3, 0.6), () => this.spray.drip(a[0], f.top(j) - 2, a[1] + 1));
      return;
    }
  }

  /** Nothing small begins for `s` seconds; the next great thing may come after `lock`. */
  private busyFor(s: number, lock: number): void {
    this.until = this.time + lock;
    this.next = this.time + s + between(this.rng, 0.5, 1) * this.params.every;
  }

  step(dt: number): void {
    this.time += dt;
    const f = this.field;
    for (let k = this.jobs.length - 1; k >= 0; k--) {
      if (this.jobs[k].at > this.time) continue;
      const [job] = this.jobs.splice(k, 1);
      job.run();
    }
    if (this.time > this.next) {
      if (this.waved) this.single();
      else this.wave();
      this.waved = true;
      this.next = this.time + between(this.rng, 0.6, 1.4) * this.params.every;
    }
    this.lean(dt);
    f.step(dt);
    for (const t of f.thuds) {
      if (t.speed < 210) continue;
      const c = f.cells[t.i];
      // Nothing splashes at the bottom of the dark.
      if (f.top(t.i) < -420) continue;
      const around = c.beside.filter((j) => j >= 0).map((j) => f.top(j));
      const h = around.length ? around.reduce((a, b) => a + b, 0) / around.length : f.top(t.i);
      const force = clamp((t.speed - 170) / 480, 0, 1);
      this.spray.burst(c, Math.max(h, f.top(t.i)), force);
      for (const j of c.beside) if (j >= 0 && f.top(j) > f.top(t.i) + 20) f.run(j, 0.35 + 0.6 * force, 0.5 + force);
    }
    this.spray.step(dt);
    this.ride();
  }

  /** The unseen foot, or the hand that is drawn across: how far each column near it is pressed. */
  private lean(dt: number): void {
    const { field: f, grow: g } = this;
    const at = this.held ?? this.foot;
    const h = this.hand;
    const want = at ? 1 : 0;
    h.much += clamp(want - h.much, -dt * 1.6, dt * 3.2);
    if (!at) return;
    if (h.much < 0.05) [h.x, h.z] = [at.x, at.z];
    const ease = 1 - Math.exp(-dt * 9);
    [h.x, h.z] = [h.x + (at.x - h.x) * ease, h.z + (at.z - h.z) * ease];
    const from = this.held ? this.path ?? at : at;
    const [dx, dz] = [at.x - from.x, at.z - from.z];
    const long = dx * dx + dz * dz;
    const [deep, wide, hold, force] = this.held ? [86 * g, 82 * g, 0.34, HAND] : [13 * g, 62 * g, 0.16, FOOT];
    for (let i = 0; i < f.n; i++) {
      const c = f.cells[i];
      const t = long ? clamp(((c.x - from.x) * dx + (c.z - from.z) * dz) / long, 0, 1) : 0;
      const [ex, ez] = [(c.x - from.x - dx * t) / wide, (c.z - from.z - dz * t) / wide];
      const d = ex * ex + ez * ez;
      if (d < 3.6) f.load(i, deep * Math.exp(-d) * (0.8 + 0.4 * hash(i, 25, 7)), hold, force);
    }
    this.path = this.held;
  }

  private ride(): void {
    const { y } = this.field;
    const top = (list: number[]) => list.reduce((m, i) => Math.max(m, y[i]), -1e3);
    this.riders.forEach((r, k) => {
      if (r.on.length) return;
      const [a, b] = [top(r.left), top(r.right)];
      const [l, q] = [a < -900 ? (b < -900 ? 0 : b) : a, b < -900 ? (a < -900 ? 0 : a) : b];
      this.rides[k * 2] = (l + q) / 2;
      this.rides[k * 2 + 1] = clamp((q - l) / Math.max(24, r.width), -0.03, 0.03);
    });
    this.riders.forEach((r, k) => {
      if (!r.on.length) return;
      this.rides[k * 2] = r.on.reduce((s, j) => s + this.rides[j * 2], 0) / r.on.length;
      this.rides[k * 2 + 1] = 0;
    });
  }

  /** Something moves fast enough for every frame. */
  get lively(): boolean {
    return this.field.speed > 66 || this.spray.bits.length > 0 || this.held !== null;
  }
  get creeping(): boolean {
    const h = this.hand;
    const at = this.held ?? this.foot;
    const lightMoves = at ? h.much < 1 || Math.hypot(at.x - h.x, at.z - h.z) > 1 : h.much > 0;
    return this.field.busy || this.jobs.length > 0 || lightMoves;
  }
  /** Seconds until something happens by itself. */
  get quietFor(): number {
    return Math.max(0.05, this.next - this.time);
  }
  /** Time that went by while nothing was drawn. */
  skip(s: number): void {
    this.time += s;
  }
}
