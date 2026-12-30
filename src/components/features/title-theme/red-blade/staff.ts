/** The two-ended blade's movement: a long staff of light in a hand one does not see. It leads the nearer end after the visitor's stroke, strikes with one end and then the other, twirls, and becomes a wheel. Pure. */
import { clamp, lerp, smoothstep, type Rect, type Rng } from "../kit";
import type { SurfaceScene } from "../kit/surface";
import { COOL, Marks } from "./cuts";

/** The man's left outline in the still, shares: x at a height. */
const CONTOUR: readonly (readonly [v: number, u: number])[] = [[0, 0.25], [0.02, 0.22], [0.2, 0.24], [0.26, 0.218], [0.42, 0.232], [0.47, 0.28], [0.54, 0.295], [0.62, 0.255], [0.7, 0.165], [0.8, 0.085], [1, 0.035]];
/** His head, for the sizes where the title stands on the picture. */
const HEAD = { left: 0.21, right: 0.61, bottom: 0.73 } as const;

export interface StaffScene {
  width: number;
  height: number;
  ink: Rect;
  texts: readonly Rect[];
  rest: { x: number; y: number; angle: number };
  /** px: the hilt, one blade, half a blade's width, and the size of the look (1 on a desktop). */
  hilt: number;
  blade: number;
  half: number;
  scale: number;
  /** The nearest place to (x, y) that is not on the man. */
  free: (x: number, y: number) => [number, number];
}

export function staffOf(s: SurfaceScene): StaffScene {
  const { still, ink, width, height } = s;
  const narrow = !s.phone && still.left < 60;
  const px = (u: number) => still.left + u * still.width;
  const py = (v: number) => still.top + v * still.height;
  const edge = (y: number) => {
    const v = clamp((y - still.top) / still.height, 0, 1);
    const i = Math.max(1, CONTOUR.findIndex(([a]) => a >= v));
    const [a, b] = [CONTOUR[i - 1], CONTOUR[i]];
    return px(lerp(a[1], b[1], (v - a[0]) / (b[0] - a[0])));
  };
  const free = (x: number, y: number): [number, number] => {
    if (!s.phone && !narrow) return [Math.min(x, edge(y) - 8), y];
    const [l, r, b] = [px(HEAD.left) - 4, px(HEAD.right) + 4, py(HEAD.bottom)];
    if (y >= b || x <= l || x >= r) return [x, y];
    const [dl, dr, db] = [x - l, r - x, b - y];
    return db < dl && db < dr ? [x, b] : dl < dr ? [l, y] : [r, y];
  };
  const place = (): { x: number; y: number; angle: number; long: number } => {
    if (s.phone) return { x: width / 2, y: ink.top - 25, angle: 0.05, long: width - 34 };
    if (narrow) return { x: Math.min(px(0.82), width - 70), y: py(0.35), angle: 1.26, long: still.height * 0.6 };
    const y = Math.max(50, ink.top - clamp(ink.top * 0.3, 40, 74));
    const right = Math.min(edge(y - 24), edge(y), edge(y + 24)) - 20;
    const long = Math.min(right - 34, 860);
    return { x: right - long / 2, y, angle: 0.07, long };
  };
  const { x, y, angle, long } = place();
  const hilt = long * 0.3;
  return { width, height, ink, texts: s.texts, rest: { x, y, angle }, hilt, blade: (long - hilt) / 2, half: clamp(long * 0.0092, 2.9, 7.4), scale: clamp(long / 640, 0.55, 1.2), free };
}

export type Act = "rest" | "lead" | "slash" | "twirl" | "wheel";
type End = 1 | -1;
/** Middle of the hilt, where the first end points, how much of the length one sees, size; `away`: 1 = the first end is the far one. */
export interface Pose {
  x: number;
  y: number;
  th: number;
  s: number;
  z: number;
}
/** Where both blades were: mouth and tip of the first end, then of the second. */
export interface Trace {
  t: number;
  at: readonly number[];
}

const STEP = 1 / 240;
/** How long light stays in the eye, s. */
export const SMEAR = 0.13;
const SLASH = { wind: 0.17, stay: 0.5, end: 0.6 } as const;
const TWIRL = 1.05;
export const WHEEL = { end: 3.1, turns: 8 } as const;
const LENS = 900;
const half = (a: number, to: number): number => a + Math.PI * Math.round((to - a) / Math.PI);
const full = (a: number, to: number): number => a + 2 * Math.PI * Math.round((to - a) / (2 * Math.PI));
const ease = (k: number): number => smoothstep(0, 1, k);

export class Staff {
  time = 0;
  act: Act = "rest";
  t = 9;
  pose: Pose;
  away: End = 1;
  private v = { x: 0, y: 0, th: 0, s: 0, z: 0 };
  /** 1 = depth is drawn: only while it turns through the room. */
  private depth = 0;
  readonly marks: Marks;
  trail: Trace[] = [];
  touch = { x: 0, y: 0, k: 0 };
  /** 1 while it is a wheel of light. */
  whirl = 0;
  readonly reach: number;
  readonly wheel: { x: number; y: number; r: number; flat: number };
  private from: Pose;
  private turn: End = 1;
  private end: End = 1;
  private hit = { x: 0, y: 0, th: 0, s: 1, side: 1 };
  private path: { x: number; y: number; t: number }[] = [];
  private at = 0;
  private there = false;
  /** The leading tip is where the stroke is: only then it cuts. */
  private on = false;
  private hovered: { x: number; y: number } | null = null;

  constructor(
    readonly scene: StaffScene,
    private rng: Rng,
  ) {
    this.marks = new Marks(rng);
    this.reach = scene.hilt / 2 + scene.blade;
    this.pose = this.home();
    this.from = { ...this.pose };
    const { ink, scale } = scene;
    const x = ink.left + ink.width / 2;
    const room = scene.free(9999, ink.top + ink.height / 2)[0] - x - 10;
    const r = Math.min(ink.width * 0.5 + 74 * scale, Math.max(room, ink.width * 0.55), scene.width - x - 8);
    this.wheel = { x, y: ink.top + ink.height / 2, r, flat: clamp((ink.height / 2 + 13 * scale) / r, 0.3, 0.7) };
  }

  /** How it hangs there: the end near the pointer dips a little towards it. */
  private home(): Pose {
    const { rest, scale } = this.scene;
    const h = this.hovered;
    const tilt = h ? clamp((rest.y - h.y) / (260 * scale), -1, 1) * clamp((h.x - rest.x) / (130 * scale), -1, 1) * 0.13 : 0;
    return { x: rest.x, y: rest.y, th: rest.angle + tilt, s: 0.995, z: 1 };
  }
  private go(act: Act): void {
    this.act = act;
    this.t = 0;
    this.from = { ...this.pose };
  }

  /** What the visitor does. */
  hover(x: number, y: number): void {
    this.hovered = { x, y };
  }
  leave(): void {
    this.hovered = null;
  }
  stroke(x0: number, y0: number, x1: number, y1: number): void {
    if (this.act === "wheel") return;
    const now = this.time;
    if (this.act !== "lead") {
      const far = (e: End) => {
        const [x, y] = this.tip(e);
        return Math.hypot(x - x0, y - y0);
      };
      this.end = far(1) <= far(-1) ? 1 : -1;
      this.path = [{ x: x0, y: y0, t: now }];
      this.at = now;
      this.there = false;
      this.go("lead");
    }
    const last = this.path[this.path.length - 1];
    // A quick stroke of few events still takes its time, or no blade could follow it.
    this.path.push({ x: x1, y: y1, t: Math.max(now, last.t + Math.hypot(x1 - last.x, y1 - last.y) / 4200) });
  }
  click(go: 1 | 2 | 3, x: number, y: number): void {
    const { scene: c } = this;
    if (this.act === "wheel") return this.burst(x, y);
    if (go === 3) return this.go("wheel");
    const [tx, ty] = c.free(x, y);
    // First one end, then the other the other way over it: the two lines cross.
    this.end = go === 1 ? 1 : -1;
    const flip = this.end < 0 ? Math.PI : 0;
    const [dx, dy] = [tx - c.rest.x, c.rest.y - ty];
    let way = Math.atan2(dy, dx) + (go === 1 ? 0.2 : -0.2) * (dx < 0 ? 1 : -1);
    const want = clamp(Math.hypot(dx, dy), this.reach * 0.45, this.reach * 0.93);
    if (go === 2) {
      for (let off = 0.95; off > 0.2; off -= 0.15) {
        const a = way + off * (dx < 0 ? -1 : 1);
        const [hx, hy] = [tx - Math.cos(a) * want, ty + Math.sin(a) * want];
        const [fx, fy] = c.free(hx, hy);
        if (hx > -20 && hy > -40 && hy < c.height && Math.hypot(fx - hx, fy - hy) < 2) {
          way = a;
          break;
        }
      }
    }
    const th = full(way + flip, this.pose.th);
    const [ux, uy] = [Math.cos(way), -Math.sin(way)];
    this.hit = { x: tx - ux * want, y: ty - uy * want, th, s: want / this.reach, side: this.pose.th >= th ? 1 : -1 };
    this.go("slash");
  }
  /** By itself: half a turn through the room, and it hangs as before. */
  twirl(turn: number): void {
    if (this.act !== "rest") return;
    this.turn = turn % 2 ? 1 : -1;
    this.go("twirl");
  }
  private burst(x: number, y: number): void {
    const { scale, height } = this.scene;
    this.marks.spray(x, y, 0, -120, 3000, 1 / 100, this.time, Math.min(height - 8, y + 90 * scale), scale);
    this.touch = { x, y, k: 1 };
  }

  private aimAt(x: number, y: number): Pose {
    const { rest, free } = this.scene;
    const r = this.reach;
    const [tx, ty] = free(x, y);
    const [ox, oy] = [tx - rest.x, ty - rest.y];
    const far = Math.hypot(ox, oy) || 1;
    const fit = clamp(far * 0.86, r * 0.4, r);
    const [ux, uy] = [ox / far, oy / far];
    return { x: tx - ux * fit, y: ty - uy * fit, th: full(Math.atan2(-uy, ux) + (this.end < 0 ? Math.PI : 0), this.pose.th), s: fit / r, z: 1 };
  }
  /** The place on the stroke the tip is led to: from its start, and nothing left out. */
  private follow(dt: number): { x: number; y: number } {
    const { path } = this;
    const [first, last] = [path[0], path[path.length - 1]];
    const [x, y] = this.tip(this.end);
    const by = (p: { x: number; y: number }) => {
      const [fx, fy] = this.scene.free(p.x, p.y);
      return Math.hypot(x - fx, y - fy) / this.scene.scale;
    };
    if (!this.there) {
      this.on = false;
      this.at = first.t;
      if (by(first) < 30 || this.t > 0.24) this.there = true;
      return first;
    }
    this.at = Math.min(last.t, this.at + dt * (last.t - this.at > 0.05 ? 1.7 : 1.05));
    if (this.at >= last.t) {
      if (by(last) < 9) this.on = false;
      if (this.time - last.t > 0.32) this.go("rest");
      return last;
    }
    this.on = true;
    let i = path.length - 1;
    while (i > 1 && path[i - 1].t > this.at) i--;
    const [a, b] = [path[i - 1], path[i]];
    const k = clamp((this.at - a.t) / Math.max(1e-4, b.t - a.t), 0, 1);
    return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) };
  }

  private seen(e: End): number {
    return e * this.away * Math.sqrt(Math.max(0, 1 - Math.min(1, this.pose.s) ** 2));
  }
  private out(e: End, far: number, depth: number): [number, number] {
    const { x, y, th, s, z } = this.pose;
    const d = (e * far * s * z * LENS) / (LENS + this.seen(e) * far * z * depth);
    return [x + Math.cos(th) * d, y - Math.sin(th) * d];
  }
  mouth(e: End): [number, number] {
    return this.out(e, this.scene.hilt * 0.49, 1);
  }
  tip(e: End): [number, number] {
    return this.out(e, this.reach, this.depth);
  }
  /** The tip one sees: he stands in front of the blade. */
  shown(e: End): [number, number] {
    const [m, t] = [this.mouth(e), this.tip(e)];
    const { free } = this.scene;
    const at = (k: number): [number, number] => [lerp(m[0], t[0], k), lerp(m[1], t[1], k)];
    for (let i = 1; i <= 30; i++) {
      const [x, y] = at(i / 30);
      const [fx, fy] = free(x, y);
      if (Math.hypot(fx - x, fy - y) > 1) return at((i - 1) / 30);
    }
    return t;
  }

  /** Lies in the room at angle `a` (0 = as at rest), seen flat by `flat`. */
  private lie(a: number, flat: number): void {
    const [c, s] = [Math.cos(a), Math.sin(a) * flat];
    this.pose.th = full(Math.atan2(s, c), a);
    this.pose.s = Math.min(0.995, Math.hypot(c, s));
    this.away = Math.sin(a) >= 0 ? 1 : -1;
  }
  private spin(): void {
    const { t, from, wheel: w, pose, scene } = this;
    if (this.act === "twirl") {
      const k = ease(clamp(t / TWIRL, 0, 1));
      const still = smoothstep(0, 0.12, k) * (1 - smoothstep(0.88, 1, k));
      this.lie(from.th + this.turn * Math.PI * k, lerp(1, 0.36, still));
      pose.y = from.y + 16 * scene.scale * Math.sin(Math.PI * k);
      this.depth = 1;
      if (t >= TWIRL) this.go("rest");
      return;
    }
    const k = clamp(t / WHEEL.end, 0, 1);
    const [to, back] = [ease(clamp(t / 0.5, 0, 1)), ease(clamp((t - WHEEL.end + 0.62) / 0.62, 0, 1))];
    const home = this.home();
    const there = to * (1 - back);
    // Quick up, long at full speed, and it runs out as it comes back.
    const spun = k + 0.07 * Math.sin(2 * Math.PI * k + Math.PI);
    const start = from.th;
    const total = full(half(home.th, start) - start, -WHEEL.turns * 2 * Math.PI);
    const flat = lerp(1, w.flat, there);
    this.lie(start + total * spun, flat);
    pose.x = back > 0 ? lerp(home.x, w.x, 1 - back) : lerp(from.x, w.x, to);
    pose.y = back > 0 ? lerp(home.y, w.y, 1 - back) : lerp(from.y, w.y, to);
    pose.z = back > 0 ? lerp(1, w.r / this.reach, 1 - back) : lerp(from.z, w.r / this.reach, to);
    this.depth = 0;
    this.whirl = smoothstep(0.1, 0.6, t) * (1 - smoothstep(WHEEL.end - 0.6, WHEEL.end - 0.1, t));
    if (t >= WHEEL.end) {
      this.whirl = 0;
      this.go("rest");
      this.v.th = 5;
    }
  }

  private cutting(dt: number): void {
    const { act, t, scene: c } = this;
    const ring = act === "wheel" && t > 0.75 && t < 0.75 + 0.42;
    const live = (act === "lead" && this.on) || (act === "slash" && t > SLASH.wind + 0.02 && t < SLASH.stay && Math.abs(this.pose.th - this.hit.th) < 0.66) || ring;
    const e = ring ? 1 : this.end;
    const [x, y] = this.tip(e);
    const old = this.trail.at(-1)?.at;
    const i = e > 0 ? 2 : 6;
    const [vx, vy] = old ? [(x - old[i]) / STEP, (y - old[i + 1]) / STEP] : [0, 0];
    this.touch.k *= Math.exp(-dt * 15);
    const [fx, fy] = c.free(x, y);
    const dry = y > 4 && y < c.height - 8 && x > 0 && Math.hypot(fx - x, fy - y) < 3 && !c.texts.some((r) => x > r.left - 8 && x < r.left + r.width + 8 && y > r.top - 6 && y < r.top + r.height + 6);
    if (!live || !dry) return this.marks.lift("steel");
    const speed = Math.hypot(vx, vy);
    this.marks.cut("steel", x, y, this.time, c.scale * 1.15, ring ? 0 : speed * 0.4);
    this.marks.spray(x, y, vx, vy, clamp(30 + speed * 0.17, 30, 260), dt, this.time, Math.min(c.height - 10, y + 150 * c.scale), c.scale);
    this.touch = { x, y, k: Math.min(1, this.touch.k + dt * 22) };
  }

  private one(dt: number): void {
    this.time += dt;
    this.t += dt;
    const { pose, v } = this;
    if (this.act === "twirl" || this.act === "wheel") {
      this.spin();
      v.x = v.y = v.s = v.z = 0;
    } else {
      let to = this.home();
      let [hand, wrist, give] = [6.4, 7, 0.74];
      if (this.act === "lead") {
        const p = this.follow(dt);
        to = this.aimAt(p.x, p.y);
        [hand, wrist, give] = [20, 32, 0.8];
      } else if (this.act === "slash") {
        const h = this.hit;
        to = { x: h.x, y: h.y, th: h.th + (this.t < SLASH.wind ? 1.1 : -0.8) * h.side, s: h.s, z: 1 };
        [hand, wrist, give] = [18, 18, 0.88];
        if (this.t > SLASH.end) this.go("rest");
      } else to.th = half(to.th, pose.th);
      const pull = (k: keyof Pose, w: number) => {
        v[k] += (w * w * (to[k] - pose[k]) - 2 * give * w * v[k]) * dt;
        pose[k] += v[k] * dt;
      };
      pull("x", hand);
      pull("y", hand);
      pull("th", wrist);
      pull("s", wrist);
      pull("z", 9);
      pose.s = clamp(pose.s, 0.3, 0.995);
      this.depth *= Math.exp(-dt * 14);
    }
    this.cutting(dt);
    this.trail.push({ t: this.time, at: [...this.mouth(1), ...this.shown(1), ...this.mouth(-1), ...this.shown(-1)] });
  }

  /** Returns whether anything still moves or glows. */
  step(dt: number): boolean {
    for (let left = Math.min(dt, 0.1); left > 1e-5; left -= STEP) this.one(Math.min(left, STEP));
    this.marks.step(dt, this.time, this.scene.scale);
    const live = this.trail.findIndex((r) => this.time - r.t <= SMEAR);
    if (live > 0) this.trail.splice(0, live);
    if (this.act !== "rest" || this.marks.sparks.length || this.touch.k > 0.02 || this.marks.heat(this.time) < COOL.steel.gone / COOL.steel.cold) return true;
    const { v, pose } = this;
    return this.t < 0.4 || Math.abs(v.x) + Math.abs(v.y) > 1.2 || Math.abs(v.th) > 0.003 || Math.abs(half(this.home().th, pose.th) - pose.th) > 0.002;
  }
}
