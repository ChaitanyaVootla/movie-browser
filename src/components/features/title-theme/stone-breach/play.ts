/** What happens to the wall: a hand that feels along it, blows, strokes, the way it closes again, and the third go. */
import { clamp } from "../kit";
import { Bits } from "./bits";
import { fly, restingBody, seat, write, type Body } from "./bodies";
import type { Scene } from "./layout";
import type { Wall } from "./masonry";
import type { StoneBreachParams } from "./params";
import { STATE, type Moment } from "./renderer";

type Rng = () => number;
const TAU = Math.PI * 2;

/** The third go, in seconds from the blow. */
const FALL_AT = 0.55;
const RISE_AT = 4.4;

export class Play {
  readonly bodies: Body[];
  readonly bits: Bits;
  readonly state: Float32Array;
  time = 0;
  goes = 0;
  /** Rain and drifting dust run on this clock; it slows down before all stands still. */
  private wind = 0;
  private blowing = 1;
  private open = 0;
  private closeAt = Infinity;
  private nextBack = 0;
  private hand: { x: number; y: number; much: number } = { x: 0, y: 0, much: 0 };
  private near = false;
  private stroke: { x: number; y: number; far: number; owed: number } | null = null;
  private home: number[] = [];
  private homeAt: number;
  private homeOpen = false;
  private idleAt: number;
  private fallen = -1;
  private wave: { x: number; y: number; at: number } | null = null;
  private moved = true;
  private stir = true;
  private readonly fallSpeed: number;

  constructor(private readonly s: Scene, private readonly wall: Wall, private readonly params: StoneBreachParams, private readonly rng: Rng) {
    this.bodies = wall.pieces.map(() => restingBody(rng() * 2 - 1));
    this.bits = new Bits(s, rng);
    this.state = new Float32Array(Math.ceil(wall.pieces.length / 256) * 256 * STATE);
    this.fallSpeed = 1900 * s.s;
    this.homeAt = params.first;
    this.idleAt = params.first + params.every * (0.8 + 0.5 * rng());
    wall.pieces.forEach((p, i) => {
      if (p.gone) this.bodies[i].mode = "gone";
      else if (s.home && Math.hypot(p.x - s.home.x, (p.y - s.home.y) * 1.12) < s.home.r * (p.deep ? 0.92 : 1.12)) this.home.push(i);
    });
    this.scatter();
    this.writeAll();
  }

  /** What broke out round him lies at the foot of the hole. */
  private scatter(): void {
    const { s, rng } = this;
    const b = s.breach;
    if (b.y + b.down < s.height) return;
    const edge = b.x - b.left;
    const loose = this.wall.pieces.map((p, i) => ({ p, i })).filter(({ p }) => p.gone && p.r < 30 * s.s && p.y > 30 * s.s && p.y < s.height - 30 * s.s && p.x < s.width - 30 * s.s);
    const n = Math.min(loose.length, 34);
    for (let k = 0; k < n; k++) {
      const { p, i } = loose[Math.floor((k / n) * loose.length)];
      const body = this.bodies[i];
      const share = rng() ** 1.4;
      const x = edge + 40 * s.s + share * (b.x - edge + 40 * s.s) + (rng() - 0.5) * 30 * s.s;
      const heap = Math.max(0, 1 - share * 1.5) * 34 * s.s * rng();
      const z = (-70 + 95 * rng()) * s.s;
      Object.assign(body, { mode: "lie", rubble: true, x: x - p.x, y: s.floor + 6 * s.s - p.r * 0.35 - heap - p.y, z: z - p.z });
      const [a, c, e] = [rng() * TAU, Math.acos(2 * rng() - 1), rng() * 3];
      const h = Math.sin(e / 2);
      body.q = [Math.sin(c) * Math.cos(a) * h, Math.sin(c) * Math.sin(a) * h, Math.cos(c) * h, Math.cos(e / 2)];
    }
  }

  private writeAll(): void {
    this.wall.pieces.forEach((p, i) => write(this.state, i * STATE, p, this.bodies[i]));
  }

  /** The state it comes to rest in: the first stone is out, its light is on the title. */
  settle(): void {
    for (const i of this.home) this.bodies[i].mode = "gone";
    if (!this.homeOpen) this.litter(this.home, 6, Infinity);
    this.expose(this.home);
    this.homeOpen = true;
    this.homeAt = Infinity;
    this.moved = true;
    this.writeAll();
  }

  private kick(i: number, x: number, y: number, hard: number, wait = 0): void {
    const { rng, s } = this;
    const p = this.wall.pieces[i];
    const b = this.bodies[i];
    const [dx, dy] = [p.x - x, p.y - y];
    const d = Math.max(8, Math.hypot(dx, dy));
    const out = p.deep && rng() < 0.45 ? -1 : 1;
    b.mode = "wait";
    b.wait = wait;
    b.t = 0;
    b.vx = ((dx / d) * (40 + 90 * rng()) * hard + (rng() - 0.5) * 50) * s.s;
    b.vy = ((dy / d) * 70 * hard - (30 + 80 * rng()) * hard) * s.s;
    b.vz = out * (out > 0 ? 170 + 260 * rng() : 220 + 120 * rng()) * s.s * (0.6 + 0.4 * hard);
    b.wx = (rng() - 0.5) * 11 + (dy / d) * 4;
    b.wy = (rng() - 0.5) * 11 - (dx / d) * 4;
    b.wz = (rng() - 0.5) * 7;
  }

  /** A blow. Breaks out what is nearest and opens cracks round it; a stroke is many small ones. */
  strike(x: number, y: number, force = 1): boolean {
    const { s, rng, wall } = this;
    if (this.fallen >= 0) return false;
    const wide = 27 * s.s * (0.62 + 0.38 * force);
    const out: number[] = [];
    let hit = 0;
    let deep = 0;
    let best = -1;
    let least = 1e9;
    wall.pieces.forEach((p, i) => {
      const b = this.bodies[i];
      if (b.mode !== "rest" && b.mode !== "back") return;
      const d = Math.hypot(p.x - x, p.y - y) - p.r * 0.55;
      if (d < least && !p.deep) [best, least] = [i, d];
      if (d > wide * 3.4) return;
      if (d < wide * (p.deep ? 0.25 + 0.3 * force : 0.7 + 0.35 * rng())) {
        this.kick(i, x, y, force, p.deep ? 0.09 + 0.1 * rng() : rng() * 0.03);
        out.push(i);
        if (p.deep) deep++;
        else hit++;
      } else if (b.mode === "rest") b.want = Math.max(b.want, clamp((1 - d / (wide * 3.4)) * (0.55 + 0.6 * rng()) * force, 0, 1));
    });
    if (!hit && !deep) {
      if (best < 0 || least > 34 * s.s) return false;
      this.kick(best, x, y, force);
      out.push(best);
      hit = 1;
    }
    this.bits.shake((i) => this.bodies[i].mode === "rest");
    this.litter(out, 3, this.params.open + 2);
    this.expose(out);
    this.closeAt = this.time + this.params.open;
    this.bits.chips(x, y, 6, Math.round((hit * 8 + 8) * (0.4 + 0.6 * force)), 190 * force, wide);
    this.bits.puff(x, y, 14, 46 * s.s * (0.7 + 0.4 * force), 0.4 * force, 0, -10);
    if (hit + deep > 2) this.bits.puff(x + (rng() - 0.5) * 30 * s.s, y + 24 * s.s, 10, 34 * s.s, 0.3, 0, 50 * s.s);
    this.stir = true;
    return true;
  }

  /** Marks what stands round a hole. */
  private expose(gone: readonly number[]): void {
    const { pieces } = this.wall;
    pieces.forEach((p, j) => {
      const b = this.bodies[j];
      if (b.mode !== "rest" || b.bare) return;
      b.bare = gone.some((i) => Math.hypot(p.x - pieces[i].x, p.y - pieces[i].y) < (p.r + pieces[i].r) * 1.25);
      if (b.bare) write(this.state, j * STATE, p, b);
    });
  }

  /** Crumbs in the lower corner of a fresh break: where a piece went and stone still stands under it. */
  private litter(gone: readonly number[], each: number, life: number): void {
    const { s, rng, wall } = this;
    for (const i of gone) {
      const p = wall.pieces[i];
      const low = p.rim.filter((q) => q[1] > p.y + p.r * 0.45);
      for (let k = 0; k < each && low.length; k++) {
        const [x, y] = low[Math.floor(rng() * low.length)];
        const held = wall.pieces.findIndex((o, j) => o.deep === p.deep && !o.gone && j !== i && this.bodies[j].mode === "rest" && Math.hypot(o.x - x, o.y - y - 9 * s.s) < o.r);
        if (held >= 0) this.bits.crumbOn(x + (rng() - 0.5) * 7 * s.s, y, (p.deep ? -0.4 - 0.2 * rng() : -0.01 - 0.2 * rng()) * s.thick, life + rng() * 2, held);
      }
    }
  }

  /** The nearest stone that still stands: a blow into a hole takes its edge. */
  private edge(x: number, y: number): { x: number; y: number } {
    let least = 1e9;
    let at = { x, y };
    this.wall.pieces.forEach((p, i) => {
      if (p.deep || p.gone || this.bodies[i].mode !== "rest") return;
      const d = Math.hypot(p.x - x, p.y - y) - p.r;
      if (d < least) [least, at] = [d, p];
    });
    return least > 0 ? at : { x, y };
  }

  /** Whether there is wall here. */
  over(x: number, y: number): boolean {
    const { s } = this;
    if (this.fallen >= 0 || x < 0 || y < 0 || x > s.width || y > s.height) return false;
    return this.wall.pieces.some((p, i) => !p.gone && !p.deep && this.bodies[i].mode === "rest" && Math.hypot(p.x - x, p.y - y) < p.r + 7 * s.s);
  }

  /** The hand feels along the wall: light finds the joints round it. */
  point(x: number, y: number): boolean {
    const had = this.near;
    this.near = this.fallen < 0 && this.over(x, y);
    if (this.stroke) this.near = true;
    if (!this.near && !had) return false;
    this.hand.x = x;
    this.hand.y = y;
    this.stir = true;
    return true;
  }

  press(x: number, y: number): boolean {
    if (this.fallen >= 0 || x < 0 || y < 0 || x > this.s.width || y > this.s.height) return false;
    this.stroke = { x, y, far: 0, owed: 0 };
    this.point(x, y);
    return true;
  }
  drag(x: number, y: number): void {
    const k = this.stroke;
    if (!k) return;
    this.point(x, y);
    const long = Math.hypot(x - k.x, y - k.y);
    if (long < 0.5) return;
    // On a phone a finger that sets out upwards scrolls the page.
    if (this.s.phone && k.far === 0 && Math.abs(y - k.y) > Math.abs(x - k.x)) return;
    const step = 21 * this.s.s;
    let at = step - k.owed;
    // It bites from where the hand set out, once it is clear that this is a stroke.
    if (k.far === 0 && long > 0) at = 0;
    if (k.far + long < 10) return;
    for (; at <= long; at += step) this.strike(k.x + ((x - k.x) * at) / long, k.y + ((y - k.y) * at) / long, 0.62);
    k.owed = long - (at - step);
    k.far += long;
    [k.x, k.y] = [x, y];
  }
  release(): void {
    this.stroke = null;
  }

  /** Every blow counts, into a hole too; the third always brings the wall down. */
  click(x: number, y: number): boolean {
    const { s } = this;
    if (x < 0 || y < 0 || x > s.width || y > s.height) return false;
    if (this.fallen >= 0) {
      this.bits.chips(x, y, 6, 8, 120, 10 * s.s);
      this.stir = true;
      return true;
    }
    const at = this.edge(x, y);
    const go = this.goes++ % 3;
    if (go === 2) this.bringDown(at.x, at.y);
    // The second blow goes deeper than the first.
    else this.strike(at.x, at.y, go === 1 ? 1.75 : 1.15);
    return true;
  }

  /** Everything comes down; then the blocks set themselves again. */
  bringDown(x: number, y: number): void {
    const { s, rng } = this;
    this.strike(x, y, 1.6);
    this.bits.shake(() => false);
    this.fallen = 0;
    this.closeAt = Infinity;
    this.homeAt = Infinity;
    this.homeOpen = true;
    this.wave = { x, y, at: this.time };
    this.near = false;
    this.wall.pieces.forEach((p, i) => {
      const b = this.bodies[i];
      if (b.mode !== "rest" && b.mode !== "back") return;
      const d = Math.hypot(p.x - x, p.y - y);
      // The foot gives way first, what it carried follows.
      const wait = FALL_AT + d / (1150 * s.s) + 0.32 * (1 - p.y / s.height) + rng() * 0.16;
      this.kick(i, x, y, 0.55, wait);
      b.vy *= 0.4;
    });
    this.stir = true;
  }

  private rise(): void {
    const { s, rng } = this;
    const { blocks, pieces } = this.wall;
    const lowest = Math.max(...blocks.map((b) => b.row));
    const homes = new Set(this.home);
    const starts = blocks.map((b) => {
      const [mx, my] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
      // Never across him: from below, and where he stands in the way from above or from the side.
      const h = s.breach;
      const clear = mx < h.x - h.left - 30 * s.s || my > h.y + h.down;
      const from: [number, number] = clear ? [0, s.height + 40 * s.s - b.y0] : my < h.y ? [0, -b.y1 - 60 * s.s] : mx < h.x ? [-b.x1 - 60 * s.s, 0] : [s.width - b.x0 + 60 * s.s, 0];
      return { from, wait: 0.45 + (lowest - b.row) * 0.3 + (b.x0 / s.width) * 0.4 + rng() * 0.12, lean: rng() - 0.5, lasts: 0.8 + 0.0005 * Math.hypot(...from) / s.s };
    });
    pieces.forEach((p, i) => {
      const b = this.bodies[i];
      if (b.rubble) return;
      if (p.gone || homes.has(i)) {
        b.mode = "gone";
        return;
      }
      const k = starts[p.block];
      Object.assign(b, { mode: "back", t: 0, wait: k.wait, sinks: b.mode === "lie", lasts: k.lasts, from: [k.from[0], k.from[1], -165 * s.s, k.lean], loose: 0.2, want: 0 });
    });
  }

  /** A piece on its way back; together with its block when the whole block comes. */
  private pose(i: number, k: number): void {
    const p = this.wall.pieces[i];
    const b = this.bodies[i];
    // It comes up behind the wall first, then forward into its place.
    const left = 1 - seat(k / 0.78);
    const deep = clamp((k - 0.5) / 0.5, 0, 1);
    b.x = b.from[0] * left;
    b.y = b.from[1] * left;
    b.z = b.from[2] * (1 - deep * deep * (3 - 2 * deep));
    const a = b.from[3] * Math.min(1, 1.4 * (1 - k)) * 0.5;
    const [sin, cos] = [Math.sin(a), Math.cos(a)];
    b.q = [0, 0, Math.sin(a / 2), Math.cos(a / 2)];
    if (this.fallen >= 0) {
      const block = this.wall.blocks[p.block];
      const [dx, dy] = [p.x - (block.x0 + block.x1) / 2, p.y - (block.y0 + block.y1) / 2];
      b.x += dx * cos - dy * sin - dx;
      b.y += dx * sin + dy * cos - dy;
    }
    if (k >= 1) {
      Object.assign(b, { mode: "rest", x: 0, y: 0, z: 0, t: 0 });
      b.q = [0, 0, 0, 1];
    }
  }

  /** The next piece to come home: the one with the most neighbours, the back of the wall before its face. */
  private closeOne(): boolean {
    const { pieces } = this.wall;
    const { s, rng } = this;
    const homes = new Set(this.home);
    let best = -1;
    let most = -1;
    let left = 0;
    pieces.forEach((p, i) => {
      const b = this.bodies[i];
      if (p.gone || homes.has(i) || (b.mode !== "gone" && b.mode !== "lie")) return;
      left++;
      let round = p.deep ? 5 : 0;
      for (let j = 0; j < pieces.length; j++) {
        const o = pieces[j];
        if (this.bodies[j].mode === "rest" && Math.abs(o.x - p.x) < 60 * s.s && Math.abs(o.y - p.y) < 60 * s.s) round += o.deep === p.deep ? 1 : 0.4;
      }
      round += rng();
      if (round > most) [best, most] = [i, round];
    });
    if (best >= 0) {
      const b = this.bodies[best];
      if (b.mode === "lie") Object.assign(b, { mode: "sink", t: 0 });
      else this.sendBack(best);
    }
    return left > 1;
  }
  private sendBack(i: number): void {
    const { s, rng } = this;
    Object.assign(this.bodies[i], { mode: "back", t: 0, wait: 0, lasts: 0.75 + 0.25 * rng(), from: [(rng() - 0.5) * 30 * s.s, 95 * s.s, -150 * s.s, (rng() - 0.5) * 1.1], loose: 0.8, want: 0 });
    this.pose(i, 0);
  }

  private byItself(): void {
    const { s, rng } = this;
    if (this.time > this.homeAt) {
      this.homeAt = Infinity;
      this.homeOpen = true;
      const h = s.home;
      if (h) {
        this.home.forEach((i) => {
          const p = this.wall.pieces[i];
          const b = this.bodies[i];
          if (b.mode !== "rest") return;
          const d = Math.hypot(p.x - h.x, p.y - h.y);
          this.kick(i, h.x, h.y, 0.45, (p.deep ? 0.95 : 0.42) + d * 0.009 + rng() * 0.2);
        });
        this.wall.pieces.forEach((p, i) => {
          const d = Math.hypot(p.x - h.x, p.y - h.y);
          if (this.bodies[i].mode === "rest" && d < 105 * s.s) this.bodies[i].want = 0.75 * (1 - d / (120 * s.s));
        });
        this.bits.chips(h.x, h.y, 6, 9, 60, 30 * s.s);
        this.litter(this.home, 6, Infinity);
        this.expose(this.home);
      } else this.strike(s.spot.x, s.spot.y, 1.1);
      this.stir = true;
    }
    if (this.time > this.idleAt) {
      this.idleAt = this.time + this.params.every * (0.7 + 0.7 * rng());
      if (this.fallen < 0 && !this.stroke) this.crumble();
    }
  }

  /** Small: a joint works, a thread of light finds it, a few crumbs trickle. */
  crumble(): void {
    const { s, rng } = this;
    const free = this.wall.pieces.map((p, i) => ({ p, i })).filter(({ p, i }) => !p.deep && this.bodies[i].mode === "rest" && p.y > 0.12 * s.height && p.y < s.logo.top + s.logo.height && p.x > 0.2 * s.width);
    const at = free[Math.floor(rng() * free.length)];
    if (!at) return;
    for (const { p, i } of free) {
      const d = Math.hypot(p.x - at.p.x, p.y - at.p.y);
      if (d < 74 * s.s) this.bodies[i].want = Math.max(this.bodies[i].want, 0.8 * (1 - d / (80 * s.s)));
    }
    this.bits.chips(at.p.x, at.p.y, 4, 6, 34, 16 * s.s);
    this.stir = true;
  }

  step(dt: number): void {
    const { s, bits, wall } = this;
    this.time += dt;
    this.byItself();
    const ground = { floor: s.floor, fall: this.fallSpeed };
    if (this.fallen >= 0) {
      const was = this.fallen;
      this.fallen += dt;
      if (was < RISE_AT && this.fallen >= RISE_AT) this.rise();
      const down = clamp((this.fallen - FALL_AT) / 1.5, 0, 1);
      const up = clamp((this.fallen - RISE_AT - 2.5) / 1.4, 0, 1);
      this.open = down * down * (3 - 2 * down) * (1 - up * up * (3 - 2 * up));
    }
    let live = false;
    let changed = false;
    let flying = 0;
    wall.pieces.forEach((p, i) => {
      const b = this.bodies[i];
      let busy = false;
      b.t += dt;
      if (b.mode === "wait") {
        b.wait -= dt;
        busy = true;
        if (this.wave) b.want = clamp(((this.time - this.wave.at) * 1500 * s.s - Math.hypot(p.x - this.wave.x, p.y - this.wave.y)) / (200 * s.s), 0, 1) * 0.34;
        else b.want = 0.9;
        if (b.wait <= 0) {
          b.mode = "fly";
          b.t = 0;
          if (this.fallen < 0 || this.rng() < 0.16) bits.chips(p.x, p.y, 4, this.fallen < 0 ? 4 : 2, 70, p.r);
        }
      } else if (b.mode === "fly") {
        busy = true;
        flying++;
        if (fly(b, p, ground, dt, s.height + 90) && (this.fallen < 0 || this.rng() < 0.22)) {
          bits.chips(p.x + b.x, s.floor - 6 * s.s, p.z + b.z, 4, 90, p.r * 0.5);
          bits.puff(p.x + b.x, s.floor - 8 * s.s, 0, p.r * 1.5, 0.28, 0, -8);
        }
        if (b.t > 4) b.mode = "gone";
      } else if (b.mode === "lie" && !b.rubble && b.t > 9) {
        Object.assign(b, { mode: "sink", t: 0 });
      } else if (b.mode === "sink") {
        busy = true;
        b.y += 60 * s.s * dt;
        if (b.t > 0.7) {
          b.mode = "gone";
          b.t = 0;
        }
      } else if (b.mode === "back") {
        busy = true;
        if (b.wait > 0) {
          b.wait -= dt;
          if (b.sinks) b.y += 240 * s.s * dt;
        }
        if (b.wait <= 0) {
          b.sinks = false;
          const k = clamp(b.t / b.lasts, 0, 1);
          this.pose(i, k);
          if (k >= 1) {
            this.pose(i, 1);
            if (this.rng() < (this.fallen < 0 ? 0.8 : 0.1)) {
              bits.chips(p.x, p.y + p.r * 0.7, 3, 2, 30, p.r * 0.7);
              if (this.rng() < 0.4) bits.puff(p.x, p.y + p.r * 0.6, 5, p.r * 1.3, 0.2);
            }
          }
        }
        else b.t = 0;
      }
      if (b.mode === "rest") {
        let want = b.want;
        if (this.near) {
          const d = Math.hypot(p.x - this.hand.x, p.y - this.hand.y) / ((this.stroke ? 96 : 78) * s.s);
          if (d < 1) want = Math.max(want, (this.stroke ? 0.9 : 0.62) * (1 - d) * (1 - d) * 1.4);
        }
        if (this.fallen > 0 && this.wave === null) want = 0;
        const gap = want - b.loose;
        if (Math.abs(gap) > 0.004) {
          b.loose += gap * (1 - Math.exp(-dt * (gap > 0 ? 16 : 2.4)));
          busy = true;
        } else if (b.loose !== want) {
          b.loose = want < 0.01 ? 0 : want;
          busy = true;
        }
        // Cracks from a blow close when the hole does.
        if (b.want > 0 && this.time > this.closeAt - this.params.open + 2.2) b.want = Math.max(0, b.want - dt * 0.35);
        if (b.want > 0 && this.closeAt === Infinity) b.want = Math.max(0, b.want - dt * 0.5);
        if (b.want > 0) live = true;
      } else if (b.mode === "wait") b.loose += (b.want - b.loose) * (1 - Math.exp(-dt * 20));
      if (busy) {
        live = true;
        changed = true;
        write(this.state, i * STATE, p, b);
      }
    });
    if (this.fallen > RISE_AT + 0.5 && !flying && !this.bodies.some((b) => b.mode === "back")) {
      this.fallen = -1;
      for (const b of this.bodies) b.bare = false;
      this.expose(this.home);
      this.wave = null;
      this.open = 0;
      this.idleAt = this.time + this.params.every;
    }
    if (this.fallen > RISE_AT) this.wave = null;
    if (this.time > this.closeAt && !this.stroke) {
      live = true;
      if (this.time > this.nextBack) {
        const more = this.closeOne();
        this.nextBack = this.time + (more ? 0.13 + 0.17 * this.rng() : 0.1);
        if (!more && !this.bodies.some((b, i) => !wall.pieces[i].gone && !this.home.includes(i) && b.mode !== "rest")) {
          this.closeAt = Infinity;
          for (const b of this.bodies) b.bare = false;
          this.expose(this.home);
        }
      }
    } else if (this.closeAt < Infinity) live = true;
    if (bits.step(dt, this.fallSpeed)) live = true;
    this.moved = this.moved || changed;
    this.stir = live || this.fallen >= 0;
    this.blowing += ((this.stir ? 1 : 0) - this.blowing) * (1 - Math.exp(-dt * (this.stir ? 6 : 2.2)));
    this.wind += dt * this.blowing;
  }

  /** Frames are needed. */
  get lively(): boolean {
    return this.stir || this.blowing > 0.03;
  }
  /** Seconds until something happens by itself. */
  get quietFor(): number {
    return Math.max(0.05, Math.min(this.homeAt - this.time, this.idleAt - this.time, this.bits.quiet || 60));
  }
  /** It slept this long. */
  skip(seconds: number): void {
    this.time += seconds;
    this.bits.skip(seconds);
    for (const b of this.bodies) if (b.mode === "lie") b.t += seconds;
  }

  moment(): Moment {
    this.bits.fill();
    const m: Moment = {
      time: this.wind, state: this.state, crumbs: this.bits.crumbData, crumbCount: this.bits.crumbs.length, dust: this.bits.dustData, dustCount: this.bits.dust.length,
      open: this.open, weather: this.open, strength: 1 - 0.3 * this.open, moved: this.moved,
    };
    this.moved = false;
    return m;
  }

  /** For a resize: the same story on the new wall. */
  follow(old: Play): void {
    this.time = old.time;
    this.goes = old.goes;
    this.idleAt = old.idleAt;
    if (old.homeOpen) this.settle();
    else this.homeAt = Math.max(old.homeAt, old.time + 0.3);
  }
}
