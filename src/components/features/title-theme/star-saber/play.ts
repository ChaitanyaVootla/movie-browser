/** The saber's movement: a heavy thing in a hand one does not see. It follows the visitor's stroke with its tip, slashes, is thrown, and comes back to its place. Pure. */
import { clamp, lerp, smoothstep, type Rng } from "../kit";
import { Marks } from "./cuts";
import { onInk, onRock, ridgeAt, spared, type StarScene } from "./layout";

export type Act = "dark" | "rise" | "rest" | "show" | "drag" | "slash" | "throw";

/** The saber at one moment, px on the hero. `x, y` = middle of the grip; `s` = how much of its length one sees (it points away the rest). */
export interface Pose {
  x: number;
  y: number;
  th: number;
  s: number;
  /** Its size: smaller when it flies off into the picture. */
  z: number;
}
export interface Trace {
  t: number;
  /** The mouth and the tip. */
  ax: number;
  ay: number;
  bx: number;
  by: number;
}
interface Aim extends Pose {
  /** How hard the hand and the wrist pull, 1/s, and how much they give. */
  hand: number;
  wrist: number;
  give: number;
}
interface Stroke {
  path: { x: number; y: number; t: number }[];
  since: number;
  /** The visitor means it: moved, or held on. */
  real: boolean;
  there: boolean;
  at: number;
  done: boolean;
}

const STEP = 1 / 240;
/** The least of its length one sees when it points away. */
const SHORT = 0.34;
/** The least of it that strikes. */
const LEAST = 0.42;
/** How long light stays in the eye, s. */
export const SMEAR = 0.13;
const RISE = { up: 1.15, fire: 1.0, end: 2.0 } as const;
const SLASH = { wind: 0.19, cut: 0.42, stay: 0.52, end: 0.62 } as const;
export const THROW = { wind: 0.34, end: 2.6, turns: 4 } as const;

const TAU = Math.PI * 2;
/** `a` turned by whole turns until it is next to `to`. */
export const near = (a: number, to: number): number => a + TAU * Math.round((to - a) / TAU);
const ease = (k: number): number => smoothstep(0, 1, k);

export class Play {
  time = 0;
  act: Act = "dark";
  /** Seconds in this act. */
  t = 0;
  pose: Pose;
  private v = { x: 0, y: 0, th: 0, s: 0, z: 0 };
  /** The blade: length 0..1, brightness, and whether it is switched on. */
  len = 0;
  power = 0;
  on = false;
  private lenV = 0;
  trail: Trace[] = [];
  readonly marks: Marks;
  /** Where it cuts now, and how strongly (0..1, falls off quickly). */
  touch = { x: 0, y: 0, k: 0, stuff: "rock" as "rock" | "ink" };
  /** Whether the saber is behind the letters now. */
  behind = 0;
  /** 1 while it whirls: its light then comes from the whole disc. */
  whirl = 0;
  goes = 0;
  /** The next thing it does by itself. */
  nextOwn = 6;
  own = true;
  private drift = { x: 0, y: 0, th: 0 };
  private stroke: Stroke | null = null;
  private hit = { x: 0, y: 0, th: 0, gx: 0, gy: 0, s: 1, side: 1 };
  private from: Pose;
  private hover: { x: number; y: number } | null = null;
  private relight = 0;
  private shown = false;
  /** px of the look, 1 on a desktop. */
  readonly scale: number;
  /** From the middle of the grip to the tip. */
  readonly reach: number;

  constructor(
    readonly scene: StarScene,
    private rng: Rng,
    private every: number,
  ) {
    this.marks = new Marks(rng);
    this.reach = scene.hilt * 0.5 + scene.blade;
    this.scale = clamp(this.reach / 520, 0.55, 1.15);
    this.pose = this.lying();
    this.from = { ...this.pose };
  }

  /** Before it wakes: low over the ground, turned down. */
  private lying(): Pose {
    const { rest, hilt } = this.scene;
    return { x: rest.x + hilt * 0.1, y: rest.y + hilt * 0.26, th: rest.angle - 0.86, s: 0.94, z: 1 };
  }
  restPose(): Pose {
    const { rest } = this.scene;
    const d = this.drift;
    let th = rest.angle + d.th;
    const h = this.hover;
    if (h) {
      const to = Math.atan2(rest.y - h.y, h.x - rest.x);
      const off = near(to, rest.angle) - rest.angle;
      th += clamp(off, -0.9, 0.9) * 0.16;
    }
    return { x: rest.x + d.x, y: rest.y + d.y, th, s: 0.985, z: 1 };
  }

  begin(): void {
    if (this.act !== "dark") return;
    this.on = true;
    this.go("rise");
  }
  private go(act: Act): void {
    this.act = act;
    this.t = 0;
    this.from = { ...this.pose };
  }
  /** The hero has changed under it: it goes on where the old one was. */
  resume(old: Play): void {
    this.goes = old.goes;
    this.time = old.time;
    if (old.act === "dark") this.t = old.t;
    else if (old.act === "rise") {
      this.begin();
      this.t = Math.min(old.t, RISE.fire);
      this.pose = { ...this.pose, th: old.pose.th };
    } else this.settle();
    this.nextOwn = this.time + this.every;
  }
  /** Everything as it is after the opening. */
  settle(): void {
    this.act = "rest";
    this.t = 9;
    this.on = true;
    this.shown = true;
    this.len = this.power = 1;
    this.pose = this.restPose();
    this.trail = [];
  }

  // What the visitor does.
  press(x: number, y: number): void {
    if (this.act === "dark") return;
    this.stroke = { path: [{ x, y, t: this.time }], since: this.time, real: false, there: false, at: this.time, done: false };
  }
  drag(x: number, y: number, real: boolean): void {
    const s = this.stroke;
    if (!s || s.done) return;
    const t = Math.max(this.time, (s.path.at(-1)?.t ?? 0) + 0.004);
    s.path.push({ x, y, t });
    if (real && !s.real) {
      s.real = true;
      this.on = true;
      this.go("drag");
    }
  }
  release(): void {
    if (!this.stroke) return;
    if (this.stroke.real) this.stroke.done = true;
    else this.stroke = null;
  }
  over(x: number, y: number): void {
    this.hover = { x, y };
  }
  /** Whether (x, y) is on the hilt. */
  onHilt(x: number, y: number): boolean {
    const { x: gx, y: gy, th, s, z } = this.pose;
    const along = (x - gx) * Math.cos(th) - (y - gy) * Math.sin(th);
    const across = (x - gx) * Math.sin(th) + (y - gy) * Math.cos(th);
    return Math.abs(along) < this.scene.hilt * 0.54 * s * z && Math.abs(across) < Math.max(15, this.scene.hilt * 0.11);
  }
  click(x: number, y: number): void {
    if (this.act === "dark" || this.act === "throw") return;
    this.stroke = null;
    if (this.onHilt(x, y) && this.act !== "slash") {
      this.on = !this.on;
      this.relight = this.time + 3.2;
      if (this.act === "rise" || this.act === "show") this.go("rest");
      return;
    }
    this.on = true;
    const n = this.goes++ % 3;
    if (n === 2) {
      this.go("throw");
      return;
    }
    const { rest, height } = this.scene;
    const tx = spared(this.scene, x, y);
    const base = near(Math.atan2(rest.y - y, tx - rest.x), this.pose.th);
    // First from below, then with the hand over it: the two lines cross.
    const over = Math.cos(base) < 0 ? 1 : -1;
    // Beside the people there is only room for a straight one.
    let th = this.scene.side < 0 && y < this.scene.floor ? base : base - 0.25 * over;
    if (n === 1) {
      // As steep as there is room for the hand, on the picture and not before the people.
      const least = this.reach * LEAST;
      for (let off = 1.05; off > 0.2; off -= 0.1) {
        th = base + off * over;
        const [hx, hy] = [tx - Math.cos(th) * least, y + Math.sin(th) * least];
        if (hy > 34 && Math.abs(spared(this.scene, hx, hy) - hx) < 1) break;
      }
    }
    const side = this.pose.th >= th ? 1 : -1;
    const [ux, uy] = [Math.cos(th), -Math.sin(th)];
    const far = clamp(Math.hypot(tx - rest.x, y - rest.y), this.reach * 0.55, this.reach * 0.93);
    // The hand stays on the picture.
    const low = uy < -0.05 ? (height - 16 - y) / -uy : uy > 0.05 ? (y - 34) / uy : far;
    const want = clamp(Math.min(far, low), this.reach * LEAST, this.reach * 0.93);
    this.hit = { x: tx, y, gx: tx - ux * want, gy: y - uy * want, th, s: want / this.reach, side };
    this.go("slash");
  }

  /** The tip wants to be at (x, y): the hand stays about where it is, and what is near to it is reached by pointing into the picture. */
  private aimAt(x: number, y: number): Pose {
    const { rest } = this.scene;
    const r = this.reach;
    const { th } = this.pose;
    const tx = spared(this.scene, x, y);
    // Right at the hand the blade keeps the way it points.
    const [ox, oy] = [tx - rest.x + Math.cos(th) * r * 0.05, y - rest.y - Math.sin(th) * r * 0.05];
    const far = Math.hypot(ox, oy) || 1;
    const [ux, uy] = [ox / far, oy / far];
    const fit = clamp(far * 0.86, r * SHORT, r);
    return { x: tx - ux * fit, y: y - uy * fit, th: near(Math.atan2(-uy, ux), th), s: fit / r, z: 1 };
  }

  private aim(dt: number): Aim {
    const { t } = this;
    const home = this.restPose();
    home.th = near(home.th, this.pose.th);
    if (this.act === "dark") return { ...this.lying(), hand: 14, wrist: 14, give: 0.75 };
    if (this.act === "rise") {
      // It trembles, comes up, and stands.
      const k = ease(clamp((t - 0.25) / (RISE.up - 0.25), 0, 1));
      const l = this.lying();
      const shiver = 0.012 * Math.sin(t * 61) * smoothstep(0, 0.2, t) * (1 - k);
      return { x: lerp(l.x, home.x, k), y: lerp(l.y, home.y, k), th: lerp(l.th, home.th, k) + shiver, s: lerp(l.s, home.s, k), z: 1, hand: 14, wrist: 14, give: 0.75 };
    }
    if (this.act === "show") {
      const p = this.showAt(t);
      return { ...this.aimAt(p.x, p.y), hand: 9, wrist: 13, give: 0.8 };
    }
    if (this.act === "drag" && this.stroke) {
      const p = this.follow(this.stroke, dt);
      return { ...this.aimAt(p.x, p.y), hand: 17, wrist: 30, give: 0.78 };
    }
    if (this.act === "slash") {
      const h = this.hit;
      if (t < SLASH.wind) return { x: h.gx, y: h.gy, th: h.th + 1.15 * h.side, s: 0.86, z: 1, hand: 16, wrist: 17, give: 0.9 };
      return { x: h.gx, y: h.gy, th: h.th - 0.78 * h.side, s: h.s, z: 1, hand: 16, wrist: t < SLASH.cut ? 16 : 11, give: 0.86 };
    }
    return { ...home, hand: 5.4, wrist: 5.6, give: 0.74 };
  }

  /** Where the tip is led while it shows what it can do: a line across the nearest rock. */
  private showAt(t: number): { x: number; y: number } {
    const { scene: c } = this;
    const k = clamp((t - 0.35) / 0.75, 0, 1);
    const right = c.words.left + c.words.width + 40;
    const x0 = c.side > 0 ? Math.min(c.edge - 30, c.rest.x + this.reach * 0.62) : c.rest.x - this.reach * 0.1;
    const x1 = c.side > 0 ? Math.max(c.rest.x - this.reach * 0.1, right) : right - 30;
    const x = lerp(x0, Math.max(x1, x0 - 260 * this.scale), ease(k));
    const low = Math.min(c.foot - 24, ridgeAt(c, x) + (c.foot - ridgeAt(c, x)) * 0.42);
    return { x, y: low - 10 * Math.sin(k * 3.1) * this.scale };
  }

  /** The place on the visitor's own stroke the tip is led to: it starts at the stroke's start and never leaves any of it out. */
  private follow(s: Stroke, dt: number): { x: number; y: number } {
    const first = s.path[0];
    const last = s.path[s.path.length - 1];
    if (!s.there) {
      const [tx, ty] = this.tip();
      if (Math.hypot(tx - spared(this.scene, first.x, first.y), ty - first.y) < 60 * this.scale || this.t > 0.17) s.there = true;
      s.at = first.t;
      return first;
    }
    const behind = last.t - s.at;
    s.at = Math.min(last.t, s.at + dt * (behind > 0.05 ? 1.7 : 1.05));
    if (s.done && s.at >= last.t) {
      const [tx, ty] = this.tip();
      if (Math.hypot(tx - spared(this.scene, last.x, last.y), ty - last.y) < 26 * this.scale || this.time - last.t > 0.45) {
        this.stroke = null;
        this.go("rest");
        this.nextOwn = this.time + this.every * (0.8 + 0.5 * this.rng());
      }
      return last;
    }
    let i = s.path.length - 1;
    while (i > 0 && s.path[i - 1].t > s.at) i--;
    if (i === 0) return first;
    const [a, b] = [s.path[i - 1], s.path[i]];
    const k = clamp((s.at - a.t) / Math.max(1e-4, b.t - a.t), 0, 1);
    return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) };
  }

  mouth(p: Pose = this.pose): [number, number] {
    const d = this.scene.hilt * 0.5 * p.s * p.z;
    return [p.x + Math.cos(p.th) * d, p.y - Math.sin(p.th) * d];
  }
  tip(p: Pose = this.pose, len = 1): [number, number] {
    const d = (this.scene.hilt * 0.5 + this.scene.blade * len) * p.s * p.z;
    return [p.x + Math.cos(p.th) * d, p.y - Math.sin(p.th) * d];
  }

  /** The thrown saber's way: up over the title, round behind it, and back low along the rock. Where it stands right of the people it draws back first and passes small, under their feet. */
  private flight(t: number): void {
    const { scene: c, from } = this;
    const { ink } = c;
    const k = clamp((t - THROW.wind) / (THROW.end - THROW.wind), 0, 1);
    const home = this.restPose();
    const mid = ink.top + ink.height * 0.5;
    const under = lerp(c.floor, c.height, 0.55);
    const way = c.side < 0 ? [
      [from.x, from.y + 8 * this.scale, 0.27],
      [lerp(c.edge, c.rest.x, 0.4), under, 0.26],
      [lerp(ink.left + ink.width, c.edge, 0.35), under, 0.25],
      [ink.left + ink.width * 0.45, mid + ink.height * 0.1, 0.25],
      [ink.left + ink.width * 0.25, mid - ink.height * 0.1, 0.36],
      [ink.left + ink.width * 0.5, mid + ink.height * 0.42, 0.25],
      [lerp(ink.left + ink.width, c.edge, 0.5), under, 0.25],
      [lerp(c.edge, c.rest.x, 0.6), under, 0.26],
      [home.x, home.y, 0.27],
    ] : [
      [from.x + 26 * this.scale, from.y + 12 * this.scale, 1],
      [lerp(ink.left + ink.width, from.x, 0.45), Math.max(ink.top - ink.height * 0.1, 60 * this.scale), 0.86],
      [ink.left + ink.width * 0.62, mid - ink.height * 0.12, 0.6],
      [ink.left + ink.width * 0.2, mid, 0.5],
      [ink.left + ink.width * 0.75, mid + ink.height * 0.28, 0.58],
      [lerp(ink.left + ink.width, home.x, 0.55), ridgeAt(c, home.x) - this.reach * 0.4, 0.8],
      [home.x, home.y, 1],
    ];
    if (t < THROW.wind) {
      const w = ease(t / THROW.wind);
      this.pose = { x: lerp(from.x, way[0][0], w), y: lerp(from.y, way[0][1], w), th: from.th - 0.55 * w, s: lerp(from.s, 1, w), z: lerp(from.z, way[0][2], w) };
      this.whirl = this.behind = 0;
      return;
    }
    // Quick away, slower far off, quick home.
    const u = (k + 0.055 * Math.sin(k * TAU)) * (way.length - 1);
    const i = Math.min(way.length - 2, Math.floor(u));
    const f = u - i;
    const at = (j: number, a: number) => way[clamp(j, 0, way.length - 1)][a];
    const curve = (a: number) => {
      const [p0, p1, p2, p3] = [at(i - 1, a), at(i, a), at(i + 1, a), at(i + 2, a)];
      return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f);
    };
    const th0 = from.th - 0.55;
    const total = near(home.th, th0 + THROW.turns * TAU) - th0;
    this.pose = { x: curve(0), y: curve(1), th: th0 + total * (0.16 * ease(k) + 0.84 * k), s: 1, z: curve(2) };
    this.whirl = smoothstep(0, 0.08, k) * (1 - smoothstep(0.93, 1, k));
    this.behind = c.side > 0 ? (u > 1.35 && u < 4.35 ? 1 : 0) : u > 2.3 && u < 5.6 ? 1 : 0;
  }

  /** Whether the tip is in something now, and leaves a line. */
  private cutting(dt: number): void {
    const { act, t, pose, scene: c } = this;
    const live =
      this.len > 0.9 &&
      ((act === "drag" && this.stroke?.there) ||
        (act === "slash" && t > SLASH.wind + 0.02 && t < SLASH.stay && Math.abs(pose.th - this.hit.th) < 0.62) ||
        (act === "show" && t > 0.36 && t < 1.2) ||
        (act === "throw" && this.whirl > 0.6 && !this.behind));
    const [x, y] = this.tip();
    const old = this.trail.at(-1);
    const [vx, vy] = old ? [(x - old.bx) / STEP, (y - old.by) / STEP] : [0, 0];
    this.touch.k *= Math.exp(-dt * 16);
    for (const stuff of ["rock", "ink"] as const) {
      const inside = stuff === "rock" ? onRock(c, x, y) && !onInk(c, x, y, 6) : onInk(c, x, y, 2) && act !== "throw";
      if (!live || !inside || Math.abs(x - spared(c, x, y)) > 5) {
        this.marks.lift(stuff);
        continue;
      }
      const speed = Math.hypot(vx, vy);
      this.marks.cut(stuff, x, y, this.time, this.scale, speed);
      this.marks.spray(x, y, vx, vy, clamp(26 + speed * 0.16, 26, 230), dt, this.time, stuff === "rock" ? y + 4 : ridgeAt(c, x) + 18, this.scale);
      this.touch = { x, y, k: Math.min(1, this.touch.k + dt * 22), stuff };
    }
  }

  /** The blade shoots out, or runs back in. */
  private fire(dt: number): void {
    if (!this.on && this.act === "rest" && this.relight && this.time > this.relight) this.on = true;
    const to = this.on && !(this.act === "rise" && this.t < RISE.fire) ? 1 : 0;
    if (to) {
      this.lenV += ((1 - this.len) * 900 - this.lenV * 52) * dt;
      this.len = clamp(this.len + this.lenV * dt, 0, 1.02);
    } else {
      this.lenV = 0;
      this.len = Math.max(0, this.len - dt * 5.2);
    }
    const want = to ? 1 : this.len > 0 ? 0.85 : 0;
    this.power += (want - this.power) * (1 - Math.exp(-dt * (to ? 13 : 20)));
  }

  /** It never crosses the people: where it would, it points away into the picture instead. */
  private spare(): void {
    const { pose, scene: c } = this;
    const [tx, ty] = this.tip();
    const to = spared(c, tx, ty);
    if (Math.abs(to - tx) < 2 || Math.abs(tx - pose.x) < 1) return;
    const soft = c.side > 0 ? 1 : clamp((c.floor - ty) / 70, 0, 1);
    const less = clamp((to - pose.x) / (tx - pose.x), 0.2, 1);
    pose.s *= lerp(1, less, soft);
    this.v.s = Math.min(0, this.v.s);
  }

  private one(dt: number): void {
    this.time += dt;
    this.t += dt;
    const { pose, v } = this;
    if (this.act === "throw") {
      const old = { ...pose };
      this.flight(this.t);
      for (const k of ["x", "y", "th", "s", "z"] as const) v[k] = (this.pose[k] - old[k]) / dt;
      if (this.t >= THROW.end) {
        // It is caught: the hand gives a little.
        v.th = -5;
        v.x *= 0.35;
        v.y *= 0.35;
        v.z = 0;
        this.behind = this.whirl = 0;
        this.go("rest");
        this.nextOwn = this.time + this.every;
      }
    } else {
      const a = this.aim(dt);
      const pull = (k: "x" | "y" | "th" | "s" | "z", w: number) => {
        v[k] += (w * w * (a[k] - pose[k]) - 2 * a.give * w * v[k]) * dt;
        pose[k] += v[k] * dt;
      };
      pull("x", a.hand);
      pull("y", a.hand);
      pull("th", a.wrist);
      pull("s", a.wrist);
      pull("z", 8);
      pose.s = clamp(pose.s, SHORT * 0.9, 1.03);
      this.whirl *= Math.exp(-dt * 9);
      this.spare();
    }
    this.fire(dt);
    this.cutting(dt);
    const [ax, ay] = this.mouth();
    const [bx, by] = this.tip(this.pose, Math.min(1, this.len));
    this.trail.push({ t: this.time, ax, ay, bx, by });
    this.next();
  }

  private next(): void {
    const { t } = this;
    if (this.act === "rise" && t > RISE.end) {
      this.go("rest");
      this.nextOwn = this.time + (this.shown ? this.every : 0.7);
    } else if (this.act === "show" && t > 1.3) {
      this.shown = true;
      this.go("rest");
      this.nextOwn = this.time + this.every;
    } else if (this.act === "slash" && t > SLASH.end) {
      this.go("rest");
      this.nextOwn = this.time + this.every;
    } else if (this.act === "rest" && this.own && this.on && this.time > this.nextOwn) {
      if (!this.shown) this.go("show");
      else {
        // It shifts in the hand.
        const { rng } = this;
        this.drift = { x: (rng() - 0.5) * 10 * this.scale, y: (rng() - 0.5) * 9 * this.scale, th: (rng() - 0.5) * 0.12 };
        this.nextOwn = this.time + this.every * (0.7 + 0.8 * rng());
      }
    }
  }

  step(dt: number): void {
    let left = dt;
    while (left > 1e-5) {
      const h = Math.min(left, STEP);
      this.one(h);
      left -= h;
    }
    this.marks.step(dt, this.time, this.scale);
    let i = 0;
    while (i < this.trail.length && this.time - this.trail[i].t > SMEAR) i++;
    if (i) this.trail.splice(0, i);
  }

  /** Nothing moves any more: only lines may still cool. */
  still(): boolean {
    if (this.act !== "rest" || this.stroke || this.t < 0.4 || this.marks.sparks.length || this.touch.k > 0.02) return false;
    if (this.on ? Math.abs(1 - this.len) > 0.002 || Math.abs(1 - this.power) > 0.01 : this.len > 0 || this.power > 0.01) return false;
    const { v, pose } = this;
    const to = this.restPose();
    return Math.abs(v.x) + Math.abs(v.y) < 1.2 && Math.abs(v.th) < 0.003 && Math.abs(near(to.th, pose.th) - pose.th) < 0.002;
  }
  /** Seconds until it wants to do something by itself. */
  untilOwn(): number {
    const own = this.own && this.on ? this.nextOwn - this.time : 60;
    return Math.max(0.05, Math.min(own, this.on ? 60 : this.relight - this.time));
  }
}
