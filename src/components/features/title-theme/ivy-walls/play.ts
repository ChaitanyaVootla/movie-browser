/** What happens to the maze: walls with weight, dust, leaves that are shaken and torn, the year that runs over it. Pure (no page, no GL). */
import { clamp } from "../kit";
import { Block, LEAF, type Ivy, type Part } from "./ivy";
import { limitsOf, NEAR, type Scene } from "./layout";
import { GRAIN, MOST_GRAINS, type Hit } from "./renderer";
import { TOUCHES } from "./scene.glsl";

/** Never. */
const NEVER = 1e9;
/** A wall may be pushed about this fast, world px a second at a still of 540. */
const TOP_SPEED = 300;
/** Side of the squares the leaves are sorted into, css px: a stroke asks only the squares it touches. */
const CELL = 40;
/** What a hand can tear. */
const LOOSE: readonly Part[] = ["crown", "door", "doorEnd", "wall", "other", "otherEnd"];
/** They go back by themselves after so many seconds. */
const LEAVE_BE = 2.6;

export interface Slab {
  x: number;
  v: number;
  min: number;
  max: number;
  /** Where its motor wants it, since when, and how fast it may run. */
  goal: number;
  pace: number;
  sway: number;
  swayV: number;
  shake: number;
  /** Grains owed. */
  owed: number;
  /** When it last struck something. */
  rang: number;
}

const cellOf = (x: number, y: number) => (Math.floor(y / CELL) + 64) * 4096 + Math.floor(x / CELL) + 1024;

interface Timed {
  at: number;
  run: () => void;
}

export class Play {
  time = 0;
  readonly wall: Slab;
  readonly door: Slab;
  readonly other: Slab;
  readonly move = new Float32Array(20);
  readonly touches = new Float32Array(TOUCHES * 4).fill(-99);
  readonly grains = new Float32Array(MOST_GRAINS * GRAIN);
  readonly life: Float32Array;
  hits: Hit[] = [];
  gust: [number, number, number, number] = [-9999, 160, 0, 0];
  season: [number, number, number, number] = [0, 0, NEVER, 3.2];
  open = 1;
  goes = 0;
  /** Changed since the last picture: [first, count] of leaves, and of grains. */
  freshLeaves: [number, number][] = [];
  freshGrains: [number, number][] = [];
  private grainAt = 0;
  private lastGrain = -9;
  private touchAt = 0;
  private year = 0;
  private busyTill = 0;
  private plan: Timed[] = [];
  private held: { slab: Slab; x: number; from: number; at: number } | null = null;
  private hand = { x: 0, y: 0, vx: 0, vy: 0, stroke: 0, at: -9 };
  private letGo = -9;
  private torn: number[] = [];
  private nextIdle: number;
  private readonly place: Float32Array;
  /** Leaves by the wall they hang on and the square they are in. */
  private readonly squares: { slab: Slab | null; cells: Map<number, number[]> }[] = [];

  constructor(readonly l: Scene, readonly ivy: Ivy, private readonly rng: () => number, private readonly every: number) {
    const lim = limitsOf(l);
    const slab = ([min, max]: [number, number]): Slab => ({ x: 0, v: 0, min, max, goal: 0, pace: 40, sway: 0, swayV: 0, shake: 0, owed: 0, rang: -9 });
    this.wall = slab(lim.wall);
    this.door = slab(lim.door);
    this.other = slab(lim.other);
    const n = ivy.leaves.length / LEAF;
    this.life = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) this.life.set([-99, NEVER, 0, 0], i * 4);
    // Where each leaf is on the screen while its wall stands at rest.
    this.place = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const o = i * LEAF;
      const k = 1 / (1 - ivy.leaves[o + 2] / l.cam.deep);
      this.place[i * 2] = l.cam.x + ivy.leaves[o] * k;
      this.place[i * 2 + 1] = l.cam.y + ivy.leaves[o + 1] * k;
    }
    for (const part of LOOSE) {
      const cells = new Map<number, number[]>();
      const { start, count } = ivy.leafSpans[part];
      for (let i = start; i < start + count; i++) {
        const key = cellOf(this.place[i * 2], this.place[i * 2 + 1]);
        const cell = cells.get(key);
        if (cell) cell.push(i);
        else cells.set(key, [i]);
      }
      const still = part === "crown" && l.phone;
      this.squares.push({ slab: still ? null : part.startsWith("door") ? this.door : part.startsWith("other") ? this.other : this.wall, cells });
    }
    this.nextIdle = every * 0.8;
  }

  private all: Slab[] = [];
  slabs(): readonly Slab[] {
    if (!this.all.length) this.all = this.l.hasDoor ? [this.wall, this.door, this.other] : [this.wall, this.other];
    return this.all;
  }
  private blockOf(s: Slab): number {
    return s === this.wall ? Block.Wall : s === this.door ? Block.Door : Block.Other;
  }
  /** The wall under this place; in the gap the one that is nearer. */
  under(x: number): Slab {
    const { l } = this;
    if (x > l.cam.x) return this.other;
    const joint = l.cam.x + (l.joint + (this.wall.x + this.door.x) / 2) * NEAR;
    return l.hasDoor && x > joint ? this.door : this.wall;
  }
  /** World x of the edge that grinds: the joint, the door's corner, the other corner. */
  private edgesOf(s: Slab): number[] {
    const { l } = this;
    if (s === this.other) return [l.other + s.x];
    if (s === this.door) return [l.joint + s.x, l.door + s.x];
    return [l.joint + s.x];
  }

  at(delay: number, run: () => void) {
    this.plan.push({ at: this.time + delay, run });
  }

  // ---- dust and leaves

  private grain(x: number, y: number, z: number, size: number, vx: number, vy: number, wait: number, heavy: number) {
    const i = this.grainAt;
    this.grains.set([x, y, z, size, vx, vy, this.time + wait, heavy], i * GRAIN);
    this.grainAt = (i + 1) % MOST_GRAINS;
    this.lastGrain = Math.max(this.lastGrain, this.time + wait);
    const last = this.freshGrains[this.freshGrains.length - 1];
    if (last && last[0] + last[1] === i) last[1]++;
    else this.freshGrains.push([i, 1]);
  }
  /** Dust along an edge from top to bottom; `much` 1 = a blow. */
  private shed(x: number, much: number, spread: number) {
    const { l, rng } = this;
    const s = l.s;
    const n = Math.round(360 * much);
    for (let i = 0; i < n; i++) {
      const y = l.top + (l.bottom - l.top) * rng() ** 1.3;
      const away = (rng() - 0.5) * 2;
      this.grain(x + away * 3 * s, y, l.front + (4 + 20 * rng()) * s, 0.55 + 0.75 * rng() * rng(), away * spread * (0.3 + rng()) * s, (rng() - 0.6) * 60 * s, rng() * 0.12, 0);
    }
    for (let i = 0; i < n / 7; i++) this.grain(x + (rng() - 0.5) * 8 * s, l.top + (l.bottom - l.top) * rng(), l.front + 14 * s, (0.9 + 1.6 * rng() * rng()) * Math.max(0.8, s), (rng() - 0.5) * 110 * s, -50 * rng() * s, rng() * 0.15, 1);
  }
  /** A thin run of sand out of a joint. */
  trickle(x: number, y: number, lasts: number, much = 1) {
    const { l, rng } = this;
    const n = Math.round(lasts * 95 * much);
    for (let i = 0; i < n; i++) this.grain(x + (rng() - 0.5) * 1.6 * l.s, y, l.front + 5 * l.s, 0.5 + 0.55 * rng() * rng(), (rng() - 0.5) * 13 * l.s, 10 * l.s, (i / n) * lasts + 0.05 * rng(), 0.12 + 0.12 * rng());
  }

  /** Shakes the leaves about here, in css px. */
  touch(x: number, y: number, much: number) {
    this.touches.set([x, y, this.time, much], this.touchAt * 4);
    this.touchAt = (this.touchAt + 1) % TOUCHES;
    this.busy(2.2);
  }
  /** Tears leaves off, at most `most` of them. */
  tear(x: number, y: number, r: number, most: number, vx: number, vy: number, chance = 1) {
    const { place, life, rng } = this;
    const near: [number, number][] = [];
    for (const { slab, cells } of this.squares) {
      const at = x - (slab ? slab.x * NEAR : 0);
      for (let cy = Math.floor((y - r) / CELL); cy <= (y + r) / CELL; cy++)
        for (let cx = Math.floor((at - r) / CELL); cx <= (at + r) / CELL; cx++)
          for (const i of cells.get(cellOf(cx * CELL, cy * CELL)) ?? []) {
            if (life[i * 4 + 1] < NEVER || life[i * 4] > this.time - 3) continue;
            const dx = place[i * 2] - at;
            const dy = place[i * 2 + 1] - y;
            const d = dx * dx + dy * dy;
            if (d > r * r || rng() > chance * (1 - 0.7 * (d / (r * r)))) continue;
            near.push([d * (0.4 + rng()), i]);
          }
    }
    near.sort((a, b) => a[0] - b[0]);
    for (const [, i] of near.slice(0, most)) this.drop(i, (vx * (0.5 + rng()) + (rng() - 0.5) * 60) / NEAR, (vy * (0.5 + rng()) - 40 * rng()) / NEAR);
  }
  private drop(i: number, vx: number, vy: number) {
    this.life.set([-99, this.time + 0.12 * this.rng(), clamp(vx, -260, 260), clamp(vy, -240, 240)], i * 4);
    this.freshLeaves.push([i, 1]);
    this.torn.push(i);
    this.busy(4);
  }
  private regrow() {
    if (!this.torn.length) return;
    for (const i of this.torn) {
      this.life.set([this.time + 0.8 * this.rng(), NEVER, 0, 0], i * 4);
      this.freshLeaves.push([i, 1]);
    }
    this.torn = [];
    this.busy(3.1);
  }

  busy(seconds: number) {
    this.busyTill = Math.max(this.busyTill, this.time + seconds);
  }

  // ---- hand

  press(x: number, y: number): boolean {
    if (y > this.l.height || y < 0) return false;
    const slab = this.under(x);
    this.held = { slab, x, from: slab.x, at: this.time };
    Object.assign(this.hand, { x, y, vx: 0, vy: 0, stroke: 0 });
    return true;
  }
  point(x: number, y: number, vx: number, vy: number): boolean {
    const h = this.hand;
    const step = Math.hypot(x - h.x, y - h.y);
    const old = this.time - h.at > 0.4 && !this.held;
    [h.x, h.y, h.vx, h.vy, h.at] = [x, y, vx, vy, this.time];
    if (old) return false;
    if (y > this.l.height + 20) return false;
    h.stroke += step;
    const speed = Math.hypot(vx, vy);
    const every = 26 * Math.max(0.6, this.l.s);
    if (h.stroke > every) {
      h.stroke = Math.min(h.stroke - every, every);
      this.touch(x, y, clamp(speed / 900, 0.12, 1) * (vx < 0 ? -1 : 1));
      if (speed > (this.held ? 260 : 900)) this.tear(x, y, 24 * Math.max(0.7, this.l.s), this.held ? 5 : 2, vx * 0.5, vy * 0.5, 0.5);
      return true;
    }
    return this.held !== null;
  }
  release(vx: number) {
    const h = this.held;
    this.held = null;
    this.letGo = this.time;
    if (!h) return;
    // A quick push goes on by the weight it has been given.
    const pull = (this.hand.x - h.x) / NEAR + h.from - h.slab.x;
    if (Math.abs(this.hand.x - h.x) > 10) h.slab.v = clamp(h.slab.v + pull * 1.5 + (vx / NEAR) * 0.1, -TOP_SPEED * this.l.s, TOP_SPEED * this.l.s);
    this.busy(1);
  }

  /** A click: a knock, a passage, a whole year. */
  click(x: number, y: number): boolean {
    if (y > this.l.height || y < 0) return false;
    if (this.year) return true;
    const kind = this.goes++ % 3;
    if (kind === 0) this.knock(x, y);
    else if (kind === 1) this.passage(x, y);
    else this.runYear(x, y);
    return true;
  }
  private strike(x: number, y: number, much: number) {
    const { l } = this;
    const slab = this.under(x);
    const [wx, wy] = [(x - l.cam.x) / NEAR, (y - l.cam.y) / NEAR];
    const inGap = x > l.cam.x + l.door * NEAR + this.door.x * NEAR && x < l.cam.x + l.other * NEAR + this.other.x * NEAR;
    if (!inGap) {
      this.hits = [...this.hits.slice(-4), { block: this.blockOf(slab), x: wx - slab.x, y: wy, at: this.time, much }];
      const s = l.s;
      for (let i = 0; i < 70 * much; i++) {
        const a = this.rng() * 6.283;
        const v = (30 + 150 * this.rng()) * s;
        this.grain(wx + Math.cos(a) * 5 * s, wy + Math.sin(a) * 5 * s, l.front + 8 * s, 0.55 + 0.7 * this.rng() ** 2, Math.cos(a) * v, Math.sin(a) * v - 30 * s, 0, 0);
        if (i % 4 === 0) this.grain(wx, wy, l.front + 14 * s, 0.9 + 2.0 * this.rng() ** 2, Math.cos(a) * v * 0.9, Math.sin(a) * v * 0.7 - 80 * s, 0, 1);
      }
    }
    this.touch(x, y, much * (this.rng() < 0.5 ? -1 : 1));
    this.tear(x, y, 92 * Math.max(0.7, l.s), Math.round(130 * much * much), 0, -40, 1);
    slab.shake = Math.max(slab.shake, 0.8 * much);
    return slab;
  }
  private knock(x: number, y: number) {
    const slab = this.strike(x, y, 1);
    // It gives way, grinds a hand's breadth, and stays there for a breath.
    const away = slab === this.other ? 1 : slab === this.door ? 1 : -1;
    slab.v = away * 84 * this.l.s;
    this.letGo = this.time;
    this.busy(6.6);
  }
  private passage(x: number, y: number) {
    const slab = this.strike(x, y, 0.7);
    const { l } = this;
    const go = (s: Slab, goal: number, pace: number) => {
      s.goal = clamp(goal, s.min, s.max);
      s.pace = pace * l.s;
    };
    const mine = slab === this.other;
    if (l.hasDoor) go(this.door, mine ? 26 * l.s : this.door.max, 120);
    else go(this.wall, this.wall.min, 80);
    go(this.other, mine ? this.other.min : 34 * l.s, mine ? 120 : 60);
    this.at(2.5, () => this.home(95));
    this.letGo = this.time + 9;
    this.at(9, () => (this.letGo = this.time - LEAVE_BE));
    this.busy(8);
  }
  /** Back to where they stood. */
  home(pace: number) {
    for (const s of this.slabs()) {
      s.goal = 0;
      s.pace = pace * this.l.s;
    }
  }
  /** A summer grows over everything, turns, falls, and the first green comes again. */
  runYear(x: number, y: number) {
    this.strike(x, y, 0.5);
    this.year = this.time;
    this.season = [0, 0, this.time + 1.75, 3.2];
    this.busy(11.4);
    this.at(11.2, () => {
      this.year = 0;
      this.season = [0, 0, NEVER, 3.2];
    });
  }

  // ---- by itself

  /** Soon after opening: the door grinds towards him, and back into its place. */
  opening() {
    const { l } = this;
    const run = l.hasDoor ? this.door : this.wall;
    this.at(0.9, () => {
      run.goal = l.hasDoor ? run.max * 0.62 : run.min;
      run.pace = 70 * l.s;
      this.other.goal = -14 * l.s;
      this.other.pace = 22 * l.s;
    });
    this.at(3.6, () => this.home(85));
    this.busy(5);
  }
  private idle() {
    const { l, rng } = this;
    const pick = rng();
    if (pick < 0.4) {
      this.gust = [-120, 150 * Math.max(0.7, l.s), 0.42, 0];
      this.busy(2.6);
    } else if (pick < 0.75) {
      const s = l.hasDoor ? this.door : this.other;
      s.goal = (s === this.door ? 9 : -7) * l.s;
      s.pace = 26 * l.s;
      this.at(1.1, () => this.home(20));
      this.trickle(this.edgesOf(s)[0], l.top + 20 * l.s * rng(), 1.3);
      this.busy(3);
    } else {
      const part = rng() < 0.5 && l.hasDoor ? "door" : "other";
      const span = this.ivy.leafSpans[part];
      for (let i = 0; i < 2 && span.count; i++) this.drop(span.start + Math.floor(span.count * (0.6 + 0.4 * rng())), (rng() - 0.5) * 30, 0);
    }
  }

  // ---- time

  private run(s: Slab, dt: number) {
    const u = this.l.s;
    const was = s.v;
    if (this.held?.slab === s) {
      // Heavier than the hand: it follows, late, and sticks and slips.
      const pull = this.held.from + (this.hand.x - this.held.x) / NEAR - s.x;
      const stuck = Math.abs(s.v) < 3 * u && Math.abs(pull) < 4 * u;
      s.v = stuck ? 0 : s.v + (pull * 58 - s.v * 13.5) * dt;
      s.goal = 0;
    } else if (this.time < this.letGo + LEAVE_BE && s.goal === 0) {
      s.v *= Math.exp(-(Math.abs(s.v) > 30 * u ? 2.6 : 6) * dt);
    } else {
      const to = s.goal - s.x;
      const grind = 0.86 + 0.14 * Math.sin(this.time * 31 + s.x) * Math.sin(this.time * 17);
      const want = clamp(to * 3.2, -s.pace, s.pace) * grind;
      s.v += (want - s.v) * Math.min(1, dt * 3.4);
      if (Math.abs(to) < 0.12 && Math.abs(s.v) < 1.2) [s.x, s.v] = [s.goal, 0];
    }
    s.v = clamp(s.v, -TOP_SPEED * u, TOP_SPEED * u);
    s.x += s.v * dt;
    const hit = s.x < s.min ? s.min : s.x > s.max ? s.max : null;
    if (hit !== null) {
      this.bang(s, Math.abs(s.v), hit === s.max && s === this.door ? this.l.door + hit : this.edgesOf(s)[0]);
      [s.x, s.v] = [hit, -s.v * 0.08];
    }
    const force = clamp((s.v - was) / Math.max(dt, 1e-3) / (900 * u), -1.6, 1.6);
    s.swayV += (-force * 42 - s.sway * 120 - s.swayV * 5) * dt;
    s.sway = clamp(s.sway + s.swayV * dt, -0.6, 0.6);
    const speed = Math.abs(s.v) / u;
    s.shake = Math.max(s.shake * Math.exp(-3.2 * dt), Math.min(0.55, speed / 260));
    if (s.shake < 0.004) s.shake = 0;
    // Dust runs out of the joints while it grinds.
    if (speed > 5) {
      s.owed += dt * Math.min(620, 60 + speed * 4.2);
      const edges = this.edgesOf(s);
      while (s.owed > 1) {
        s.owed--;
        const { l, rng } = this;
        const e = edges[Math.floor(rng() * edges.length)];
        const from = l.top + (l.bottom - l.top) * rng() ** 2.2;
        this.grain(e + (rng() - 0.5) * 5 * u, from, l.front + (3 + 9 * rng()) * u, 0.6 + 0.9 * rng() ** 3, -s.v * 0.15 + (rng() - 0.5) * 26 * u, 14 * u, rng() * 0.05, rng() < 0.08 ? 1 : 0.2 * rng());
      }
      if (this.rng() < dt * speed * 0.02) {
        const e = this.l.cam.x + edges[0] * NEAR;
        this.tear(e, this.rng() * this.l.height, 60 * u, 1, 0, 0, 0.5);
      }
    }
  }
  /** Stone against stone. */
  private bang(s: Slab, speed: number, x: number) {
    const u = this.l.s;
    const much = clamp((speed / u - 14) / 150, 0, 1);
    if (much <= 0.02 || this.time < s.rang + 0.22) return;
    s.rang = this.time;
    s.shake = Math.max(s.shake, 0.35 + 0.9 * much);
    this.shed(x, 0.35 + much, 60 + 90 * much);
    const e = this.l.cam.x + x * NEAR;
    for (let i = 0; i < 3; i++) this.tear(e, (0.15 + 0.35 * i) * this.l.height, 110 * u, Math.round(1 + 5 * much), 0, 0, 0.35);
    this.busy(2.6);
  }

  step(dt: number) {
    this.time += dt;
    const due = this.plan.filter((p) => p.at <= this.time);
    if (due.length) {
      this.plan = this.plan.filter((p) => p.at > this.time);
      due.forEach((p) => p.run());
    }
    for (const s of this.slabs()) this.run(s, dt);
    const { wall, door, l } = this;
    if (l.hasDoor && door.x < wall.x) {
      // The door has met the wall: from now on they go together.
      const hard = wall.v - door.v;
      const v = (wall.v * 1.6 + door.v) / 2.6;
      const mid = this.held?.slab === wall ? wall.x : this.held?.slab === door || wall.goal === 0 ? door.x * 0.5 + wall.x * 0.5 : wall.x;
      if (hard > 14 * l.s) this.bang(door, hard, l.joint + mid);
      if (hard > 14 * l.s) wall.shake = Math.max(wall.shake, door.shake * 0.8);
      wall.x = clamp(mid, wall.min, wall.max);
      door.x = wall.x;
      [wall.v, door.v] = [v, v];
    }
    // Less day comes in the more the passage is shut.
    const wide = (l.other + this.other.x - l.door - (l.hasDoor ? door.x : wall.x)) / (l.other - l.door);
    this.open += (clamp(0.42 + 0.58 * wide, 0.5, 1.12) - this.open) * Math.min(1, dt * 8);
    if (this.gust[2] > 0) {
      this.gust[0] += dt * l.width * 0.62;
      if (this.gust[0] > l.width + 420) this.gust[2] = 0;
    }
    if (this.year) {
      const t = this.time - this.year;
      this.season[0] = clamp(t / 1.15, 0, 1);
      this.season[1] = clamp((t - 0.8) / 0.9, 0, 1);
    }
    this.slabs().forEach((s) => {
      const o = this.blockOf(s) * 4;
      const jolt = s.shake > 0.3 ? (s.shake - 0.3) * 1.1 * Math.sin(this.time * 71) : 0;
      this.move.set([s.x + jolt * l.s, s.sway, s.shake, 0], o);
    });
    if (!l.hasDoor) this.move.set(this.move.subarray(4, 8), 8);
    // Once all is quiet, what was torn off sprouts again.
    if (this.torn.length && !this.held && this.time > this.letGo + 3 && this.still()) this.regrow();
    if (this.time > this.nextIdle && !this.held && !this.year && this.still() && !this.moving) {
      this.nextIdle = this.time + this.every * (0.7 + 0.6 * this.rng());
      this.idle();
    }
  }
  private still(): boolean {
    return this.slabs().every((s) => s.v === 0 && s.x === s.goal);
  }
  /** The passage between the wall with the title and the door. */
  get slit(): [number, number, number] {
    const { l, wall, door } = this;
    if (!l.hasDoor) return [0, 0, 0];
    return [l.joint + wall.x, l.joint + door.x, clamp((door.x - wall.x - 3 * l.s) / (30 * l.s), 0, 1)];
  }
  /** Whether another picture is needed soon. */
  get moving(): boolean {
    return this.held !== null || this.busyTill > this.time || this.lastGrain + 2.7 > this.time || !this.still() || this.slabs().some((s) => s.shake > 0 || Math.abs(s.sway) > 0.002 || Math.abs(s.swayV) > 0.02) || this.gust[2] > 0;
  }
  /** Seconds until something happens by itself. */
  get quietFor(): number {
    return Math.max(0.05, Math.min(this.nextIdle, ...this.plan.map((p) => p.at)) - this.time);
  }
  skip(seconds: number) {
    this.time += Math.min(seconds, this.quietFor);
  }
}

