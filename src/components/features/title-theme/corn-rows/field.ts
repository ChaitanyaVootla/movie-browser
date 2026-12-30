/**
 * Corn rows: how the corn moves. Each stalk is a spring that leans; "it" is only a place on the ground that runs, and what is near
 * bends out of its way. Loud hands call it, slow ones only stir a leaf. After a run everything is dead still, then the corn gets up.
 */
import type { PointerSample } from "../kit";
import { clamp, lerp } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";
import { Timeline, type Go } from "../kit/surface/events";
import type { StrokeStep } from "../kit/surface/hand";
import { ground, plantCorn, rowAt, TALL, topsAt, type CornScene, type Stalk } from "./layout";
import type { Player } from "./run-own";

/** Lean to the right, lean towards us, how much the leaves flap, broken over (-1 to the left, 1 to the right). */
export const MOVE_FLOATS = 4;
/** Hands faster than this (css px/s) are heard. */
export const LOUD = 950;
const SPRING = 52;
const DRAG = 2.7;
/** After a run nothing swings on. */
const SILENT = 9;
/** A hand bends a stalk so far, radians: it never lies down. */
const HAND = 0.5;

/** A place in the field as one sees it: css px across, and px a metre. */
interface Spot {
  x: number;
  k: number;
}
interface Runner {
  path: (q: number) => Spot;
  at: Spot;
  done: number;
  long: number;
  /** How far it bends the corn, and how long that stays down. */
  force: number;
  hold: number;
}
export interface Chaff {
  x: number;
  y: number;
  k: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  size: number;
  life: number;
  /** 0 a shred of leaf, 1 a puff of dust and pollen. */
  soft: number;
}

const ease = (q: number) => q * q * (3 - 2 * q);
/** A curve through the field: `x` is bent like a bow, `k` grows evenly, as what comes at one does. */
const bow = (a: Spot, b: Spot, x1: number, x2: number, slow = 1) => (q: number): Spot => {
  const p = 1 - q;
  return { x: p * p * p * a.x + 3 * p * p * q * x1 + 3 * p * q * q * x2 + q * q * q * b.x, k: a.k * Math.pow(b.k / a.k, Math.pow(q, slow)) };
};

export class Field implements Player {
  readonly stalks: Stalk[];
  readonly move: Float32Array<ArrayBuffer>;
  readonly chaff: Chaff[] = [];
  /** The farm's red lamps, 0..1. */
  red = 0;
  /** How hard something brushes past the letters, css px. */
  shove = 0;
  private readonly spots: { x: number; z: number }[];
  private readonly vx: Float32Array;
  private readonly vz: Float32Array;
  private readonly restX: Float32Array;
  private readonly restZ: Float32Array;
  /** So long a stalk stays where it was bent, s. */
  private readonly hold: Float32Array;
  /** Broken over to there; only what stands tall in the picture breaks, the rest only bends. */
  private readonly snap: Float32Array;
  private readonly tall: boolean[];
  private readonly still: number[] = [];
  private readonly time = new Timeline();
  private runners: Runner[] = [];
  private rings: { x: number; z: number; r: number; much: number }[] = [];
  private busyTill = -9;
  private silentTill = -9;
  private clock = 0;

  constructor(private readonly s: CornScene, private readonly rng: Rng) {
    this.stalks = plantCorn(s, rng);
    const n = this.stalks.length;
    this.move = new Float32Array(n * MOVE_FLOATS);
    [this.vx, this.vz, this.restX, this.restZ, this.hold, this.snap] = [new Float32Array(n), new Float32Array(n), new Float32Array(n), new Float32Array(n), new Float32Array(n), new Float32Array(n)];
    this.spots = this.stalks.map((p) => ground(s, p.x, p.k));
    this.tall = this.stalks.map((p) => p.k > s.title && p.root - TALL * p.size * p.k * 0.6 < s.height - 30);
    // Nobody planted it with a ruler.
    this.stalks.forEach((_, i) => {
      this.move[i * MOVE_FLOATS] = between(rng, -0.05, 0.05);
      this.move[i * MOVE_FLOATS + 1] = between(rng, -0.04, 0.04);
      this.still.push(this.move[i * MOVE_FLOATS], this.move[i * MOVE_FLOATS + 1]);
    });
  }

  private get wide(): number {
    return Math.min(this.s.end, this.s.width);
  }

  /** Something loud: the leaves shiver outwards from there. */
  private noise(x: number, y: number, much: number): void {
    const sx = clamp(x, 14, this.wide - 14);
    this.rings.push({ ...ground(this.s, sx, rowAt(this.s, sx, y)), r: 0, much });
  }

  private run(path: Runner["path"], long: number, wait: number, { force = 1, hold = 0.25 } = {}): void {
    this.time.after(wait, () => this.runners.push({ path, at: path(0), done: 0, long, force, hold }));
  }

  /** Nothing moves any more, for a while. */
  private silence(wait: number, long: number): void {
    this.time.after(wait, () => (this.silentTill = this.clock + long));
  }

  /** From far back in a curve straight at us; before us the last stalks break to both sides. Then: nothing. */
  private come(x: number, wait: number): void {
    const { s } = this;
    const right = s.ink.left + s.ink.width;
    // It breaks through where one can see it: not under the texts.
    const to = s.phone ? clamp(x, 60, s.width - 60) : clamp(lerp(x, (right + this.wide) / 2, x < right - 40 ? 0.85 : 0.35), right - 10, this.wide - 80);
    const from = s.phone ? (to > s.width / 2 ? 40 : s.width - 40) : s.ink.left + s.ink.width * (to > right + 90 ? 0.16 : 0.34);
    const swing = to + (to - from) * (s.phone ? 0.35 : 0.3);
    this.run(bow({ x: from, k: s.far * 0.95 }, { x: to, k: s.near * 1.12 }, lerp(from, to, 0.1), Math.min(swing, this.wide + 10)), 1.5, wait, { force: 1, hold: 1.5 });
    this.silence(wait + 1.75, 2.4);
    this.busyTill = this.clock + wait + 2.6;
  }

  /** Once round the letters: behind them, and back before them. */
  private circle(wait: number): void {
    const { s } = this;
    const mid = s.ink.left + s.ink.width / 2;
    const reach = s.ink.width / 2 + (s.phone ? 30 : 96);
    const [back, front] = [s.title * 0.42, s.title * 1.75];
    this.run((q) => {
      const a = (q * 2.12 - 0.06) * Math.PI;
      return { x: mid + Math.cos(a) * reach, k: Math.sqrt(back * front) * Math.pow(front / back, -Math.sin(a) / 2) };
    }, 2.3, wait, { force: 1, hold: 0.8 });
    this.silence(wait + 2.5, 2);
    this.busyTill = this.clock + wait + 3.2;
  }

  /** Three at once, from the left, from the right and from far back; they meet at the letters. */
  private three(wait: number): void {
    const { s } = this;
    const w = this.wide;
    const mid = s.ink.left + s.ink.width * 0.55;
    const k = s.title;
    const long = 1.5;
    const one = { force: 1, hold: 0.75 };
    this.run(bow({ x: -20, k: s.far * 2 }, { x: mid - s.ink.width * 0.3, k }, w * 0.08, mid - s.ink.width * 0.42), long, wait, one);
    this.run(bow({ x: w + 10, k: s.far * 2 }, { x: mid + s.ink.width * 0.34, k }, w * 0.92, mid + s.ink.width * 0.6), long, wait, one);
    this.run(bow({ x: mid + s.ink.width * 0.16, k: s.far * 0.95 }, { x: mid, k }, mid + s.ink.width * 0.3, mid - s.ink.width * 0.2), long, wait, one);
    this.time.after(wait + long, () => this.burst(mid));
    this.silence(wait + long + 0.45, 2.2);
    this.busyTill = this.clock + wait + long + 3;
  }

  /** Where they meet the corn round the letters is thrown apart. */
  private burst(mid: number): void {
    const { s, rng } = this;
    this.shove = 7;
    const reach = s.ink.width * 0.5 + (s.phone ? 40 : 150);
    this.stalks.forEach((p, i) => {
      const d = Math.abs(p.x - mid) / reach;
      if (d > 1 || p.k < s.title * 0.45) return;
      const w = 1 - d * d * 0.7;
      const way = p.x < mid ? -1 : 1;
      this.bend(i, way * 0.6 * w * between(rng, 0.7, 1.1), 0.25 * w, 1.1 * w, 1, 0.55 * w);
      if (rng() < 0.55) this.fly(p.x, topsAt(s, p.x, p.k) + 0.3 * p.k, p.k, way * p.k * 1.6);
      if (rng() < 0.22) this.puff(p.x, topsAt(s, p.x, p.k) + 0.3 * p.k, p.k, way * p.k);
    });
  }

  click(go: Go, x: number, y: number): void {
    this.noise(x, y, 1);
    this.push(x, y, 0, 0.7);
    if (go === 1) this.come(x, 0.3);
    else if (go === 2) this.circle(0.3);
    else {
      this.time.over(0.9, (q) => (this.red = Math.max(this.red, ease(q))));
      this.time.over(2.2, (q) => (this.red = q < 1 ? 1 - ease(q) : 0), 4.2);
      this.three(0.75);
    }
  }

  /** Bends one stalk to there, and keeps it for `hold` s. */
  private bend(i: number, x: number, z: number, hold: number, flap: number, snap: number): void {
    // Near us they bend less, or they would leave the picture and leave a hole.
    const { k, x: at } = this.stalks[i];
    const { ink, title } = this.s;
    const most = k <= title ? 0.72 : this.tall[i] ? 0.34 : 0.24;
    // What stands right beside the letters falls away from them.
    const off = at - ink.left - ink.width;
    if (k > title && off > -20 && off < k * 1.1) x = Math.abs(x);
    this.restX[i] = clamp(x, -most, most);
    this.restZ[i] = clamp(z, -0.4, 0.4);
    if (this.tall[i]) this.snap[i] = Math.sign(x) * Math.max(Math.abs(this.snap[i]), snap);
    this.hold[i] = Math.max(this.hold[i], hold);
    this.vx[i] += (x - this.move[i * MOVE_FLOATS]) * 5;
    this.vz[i] += (z - this.move[i * MOVE_FLOATS + 1]) * 4;
    this.move[i * MOVE_FLOATS + 2] = Math.max(this.move[i * MOVE_FLOATS + 2], flap);
  }

  /** The hand bends stalks; they spring back at once and swing out. */
  private push(x: number, y: number, way: number, much: number): void {
    const k = rowAt(this.s, clamp(x, 14, this.wide - 14), y);
    this.stalks.forEach((p, i) => {
      if (p.k < k * 0.55 || p.k > k * 1.9) return;
      const d = (p.x - x) / (26 + 0.34 * p.k);
      const top = p.root - TALL * p.size * p.k;
      if (Math.abs(d) > 1 || y < top - 0.35 * p.k || y > top + 2 * p.k) return;
      const w = (1 - d * d) * much;
      const side = way || Math.sign(d) || 1;
      // Up to so far and no farther: speed for a swing of HAND.
      const most = HAND * Math.sqrt(SPRING) * w;
      if (side * this.vx[i] < most) this.vx[i] = side * most;
      this.vz[i] = Math.min(this.vz[i], -1.1 * w);
      this.move[i * MOVE_FLOATS + 2] = Math.max(this.move[i * MOVE_FLOATS + 2], w);
      if (this.rng() < 0.07 * much) this.fly(p.x, top + 0.4 * p.k, p.k, side * 80);
    });
  }

  stroke({ from, to, speed }: StrokeStep): void {
    const way = Math.sign(to.x - from.x) || 1;
    this.push(to.x, to.y, way, clamp(0.45 + speed / 2200, 0.45, 1));
    if (speed > LOUD * 0.8) this.call(to.x, to.y);
  }

  private call(x: number, y: number): void {
    if (this.clock < this.busyTill) return;
    this.noise(x, y, 0.8);
    this.come(x, 0.35);
  }

  hover(p: PointerSample): boolean {
    const speed = Math.hypot(p.vx, p.vy);
    if (p.x > this.s.end + 30 || p.y > this.s.height || p.y < 0) return false;
    if (speed > LOUD) this.call(p.x, p.y);
    if (speed < 20) return false;
    const k = rowAt(this.s, clamp(p.x, 14, this.wide - 14), p.y);
    let any = false;
    this.stalks.forEach((q, i) => {
      if (q.k < k * 0.65 || q.k > k * 1.6) return;
      const d = Math.abs(q.x - p.x) / (20 + 0.26 * q.k);
      const top = q.root - TALL * q.size * q.k;
      if (d > 1 || p.y < top - 0.2 * q.k || p.y > top + 1.8 * q.k) return;
      any = true;
      const w = (1 - d) * Math.min(1, speed / 700);
      this.vx[i] = clamp(this.vx[i] + clamp(p.vx / 900, -1, 1) * 1.1 * w, -3, 3);
      this.move[i * MOVE_FLOATS + 2] = Math.max(this.move[i * MOVE_FLOATS + 2], 0.55 * w);
    });
    return any || speed > LOUD;
  }

  alone(turn: number): void {
    // Over the hill behind the title, from one side to the other, nearer and away again; then it listens.
    const { s } = this;
    const w = this.wide;
    const right = turn % 2 === 1;
    const [a, b] = right ? [w + 10, s.ink.left + s.ink.width * 0.12] : [-10, w - 60];
    const path = bow({ x: a, k: s.far * 1.2 }, { x: b, k: s.title * 0.7 }, lerp(a, b, 0.25), lerp(a, b, 0.75));
    this.run(path, 1.9, 0, { force: 1, hold: 0.8 });
    this.silence(2.6, 1.6);
    this.busyTill = this.clock + 1.2;
  }

  private fly(x: number, y: number, k: number, vx: number): void {
    if (this.chaff.length > 230) return;
    const { rng } = this;
    this.chaff.push({ soft: 0, x, y, k: k * 1.05, vx: vx + between(rng, -0.5, 0.5) * k, vy: -between(rng, 0.5, 2.1) * k, turn: rng() * 6, spin: between(rng, -7, 7), size: Math.min(between(rng, 0.03, 0.085) * k, between(rng, 5, 11)), life: between(rng, 0.8, 1.6) });
  }

  /** Dust and pollen, shaken out of the tassels. */
  private puff(x: number, y: number, k: number, vx: number): void {
    const { rng, s } = this;
    // No dust before the letters.
    if (this.chaff.length > 200 || (k > s.title * 0.8 && x < s.ink.left + s.ink.width + 40)) return;
    this.chaff.push({ soft: 1, x: x + between(rng, -0.4, 0.4) * k, y, k, vx: vx * 0.3 + between(rng, -0.4, 0.4) * k, vy: -between(rng, 0.25, 0.9) * k, turn: rng() * 6, spin: between(rng, -0.5, 0.5), size: Math.min(between(rng, 0.25, 0.7) * k + 6, 34), life: between(rng, 0.7, 1.3) });
  }

  private drive(r: Runner, dt: number): void {
    const { s, spots, stalks, rng } = this;
    r.done = Math.min(1, r.done + dt / r.long);
    const was = r.at;
    r.at = r.path(r.done);
    const steps = Math.min(8, Math.ceil(Math.abs(Math.log(r.at.k / was.k)) * 14 + Math.abs(r.at.x - was.x) / 14)) || 1;
    for (let j = 1; j <= steps; j++) {
      const [x, k] = [lerp(was.x, r.at.x, j / steps), lerp(was.k, r.at.k, j / steps)];
      const at = ground(s, x, k);
      // Far off the wake is wider than a man, or nobody would see it.
      const wide = Math.max(1.05, 34 / k);
      const deep = Math.max(wide, at.z * 0.11);
      for (let i = 0; i < spots.length; i++) {
        const [dx, dz] = [(spots[i].x - at.x) / wide, (spots[i].z - at.z) / deep];
        const d = dx * dx + dz * dz;
        if (d >= 1) continue;
        const w = (1 - d) * r.force;
        const p = stalks[i];
        const front = p.k > s.title * 1.2 ? 1 : 0;
        const way = dx + 0.12 * Math.sin(p.seed * 40) >= 0 ? 1 : -1;
        const far = (0.62 + 0.38 * front) * Math.min(1, w * 1.7);
        if (Math.abs(this.restX[i]) > far && this.hold[i] > 0) continue;
        this.bend(i, way * far * (0.85 + 0.3 * p.tone), 0.35 * w, r.hold * (0.6 + 0.4 * front) * between(rng, 0.85, 1.1), 1, Math.min(1, w * 2) * between(rng, 0.75, 1));
        if (rng() < 0.16 * w) this.puff(p.x, topsAt(s, p.x, p.k) + 0.25 * p.k, p.k, way * p.k * 0.6);
        if (p.k > 20 && rng() < 0.2 * w * (1 + front)) this.fly(p.x, topsAt(s, p.x, p.k) + 0.5 * p.k, p.k, way * p.k * (0.8 + front));
      }
      if (Math.abs(Math.log(k / s.title)) < 0.4 && x > s.ink.left - 20 && x < s.ink.left + s.ink.width + 40) this.shove = Math.max(this.shove, 2.2);
    }
  }

  step(dt: number, clock: number): boolean {
    this.clock = clock;
    this.time.step(clock);
    const { move, vx, vz, restX, restZ, hold, snap, spots, still } = this;
    for (const r of this.runners) this.drive(r, dt);
    this.runners = this.runners.filter((o) => o.done < 1);
    this.shove *= Math.exp(-dt * 6);
    if (this.shove < 0.05) this.shove = 0;

    for (const ring of this.rings) {
      const was = ring.r;
      ring.r += dt * (7 + ring.z * 0.5);
      for (let i = 0; i < spots.length; i++) {
        const d = Math.hypot(spots[i].x - ring.x, spots[i].z - ring.z);
        if (d < was || d >= ring.r) continue;
        const much = ring.much / (1 + d * 0.28);
        vx[i] += (spots[i].x > ring.x ? 1 : -1) * 1.5 * much;
        move[i * MOVE_FLOATS + 2] = Math.max(move[i * MOVE_FLOATS + 2], 0.75 * much);
      }
    }
    this.rings = this.rings.filter((o) => o.r < 9 + o.z * 0.5);

    const silent = clock < this.silentTill;
    const drag = Math.exp(-dt * (silent ? SILENT : DRAG));
    const calm = Math.exp(-dt * (silent ? 7 : 2.4));
    const up = Math.exp(-dt * 2.6);
    const breaks = 1 - Math.exp(-dt * 15);
    let most = 0;
    for (let i = 0, o = 0; i < spots.length; i++, o += MOVE_FLOATS) {
      if (hold[i] > 0) hold[i] = Math.max(0, hold[i] - dt);
      else if (restX[i] || restZ[i]) {
        restX[i] = Math.abs(restX[i]) < 0.006 ? 0 : restX[i] * up;
        restZ[i] = Math.abs(restZ[i]) < 0.006 ? 0 : restZ[i] * up;
      }
      if (hold[i] <= 0 && snap[i]) snap[i] = Math.abs(snap[i]) < 0.01 ? 0 : snap[i] * up;
      if (move[o + 3] !== snap[i]) move[o + 3] = Math.abs(snap[i] - move[o + 3]) < 0.002 ? snap[i] : move[o + 3] + (snap[i] - move[o + 3]) * breaks;
      const [hx, hz] = [still[i * 2] + restX[i], still[i * 2 + 1] + restZ[i]];
      vx[i] = (vx[i] + (hx - move[o]) * SPRING * dt) * drag;
      vz[i] = (vz[i] + (hz - move[o + 1]) * SPRING * dt) * drag;
      move[o] = clamp(move[o] + vx[i] * dt, -1.25, 1.25);
      move[o + 1] = clamp(move[o + 1] + vz[i] * dt, -1.1, 1.1);
      move[o + 2] *= calm;
      const e = Math.abs(vx[i]) + Math.abs(vz[i]) + move[o + 2] * 0.5 + (Math.abs(move[o] - hx) + Math.abs(move[o + 1] - hz)) * 4 + Math.abs(restX[i]) + Math.abs(restZ[i]) + Math.abs(move[o + 3]) * 4;
      if (e < 0.03) {
        move[o] = hx;
        move[o + 1] = hz;
        move[o + 2] = vx[i] = vz[i] = 0;
      } else most = Math.max(most, e);
    }
    for (const c of this.chaff) {
      c.life -= dt;
      c.vx *= Math.exp(-dt * 1.5);
      c.vy = c.vy * Math.exp(-dt * 1.7) + (c.soft ? -0.05 : 0.95) * c.k * dt;
      if (c.soft) c.size += c.k * 0.45 * dt;
      c.x += (c.vx + Math.sin(clock * 5 + c.spin) * 0.12 * c.k) * dt;
      c.y += c.vy * dt;
      c.turn += c.spin * dt;
    }
    for (let i = this.chaff.length - 1; i >= 0; i--) if (this.chaff[i].life <= 0) this.chaff.splice(i, 1);
    return most > 0 || this.runners.length > 0 || this.rings.length > 0 || this.chaff.length > 0 || this.time.next() < Infinity;
  }
}

