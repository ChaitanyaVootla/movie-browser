/** The shield wall (pure): how the shields stand, lean, are knocked and lock again, and the arrows in them. Css px, z towards us. */
import { between, clamp, type Point, type Rng } from "../kit";
import type { SurfaceScene } from "../kit/surface";

export interface Shield {
  /** Where its middle stands in the wall, and its radius. */
  readonly home: Point;
  readonly r: number;
  readonly seed: number;
  /** The one in front that carries the title. */
  readonly first: boolean;
  /** 0 in the wall .. 1 far behind it, in the dark. */
  readonly back?: number;
  /** Away from home, and the lean about both axes (rad); each with its speed. */
  x: number;
  y: number;
  lean: number;
  nod: number;
  vx: number;
  vy: number;
  vl: number;
  vn: number;
  /** Where it is told to stand: 0 in the wall .. 1 opened. */
  readonly out: Point;
}

export interface Arrow {
  /** On its shield, in radii. */
  u: number;
  v: number;
  on: number;
  /** Which way it came, towards us. */
  dir: readonly [number, number, number];
  long: number;
  /** Seconds since it left the bow; it sticks from FLIGHT on. */
  age: number;
  /** Broken off: it falls by itself. */
  loose: { x: number; y: number; vx: number; vy: number; turn: number; spin: number; size: number } | null;
}

export const FLIGHT = 0.12;
export const MOST_ARROWS = 44;

/** On a narrow desk the title stands on the man himself: the wall then keeps below the faces and carries no title. */
export function isLow(s: SurfaceScene): boolean {
  const man = s.people.reduce((m, p) => Math.min(m, p.x), Infinity);
  return !s.phone && man < s.ink.left + s.ink.width + 40;
}

/** Where the wall ends to the right: over the still's own first shield, never at the men. */
export function wallEdge(s: SurfaceScene): number {
  if (s.phone) return s.width + 40;
  if (isLow(s)) return s.ink.left + s.ink.width + 170 * (s.height / 540);
  return Math.min(s.still.left + s.still.width * 0.35, s.ink.left + s.ink.width + 232 * (s.height / 540));
}

/** Wide pages: the still begins far right of the wall. Two more stand further back and lead over to the first shield in it. */
export function standBehind(s: SurfaceScene): Shield[] {
  if (s.phone || isLow(s) || s.still.left < 500) return [];
  const k = s.height / 540;
  const edge = wallEdge(s);
  const end = s.still.left + s.still.width * 0.1;
  if (end < edge + 40 * k) return [];
  const one = (x: number, up: number, r: number, back: number, outX: number, outY: number): Shield => ({
    home: { x, y: up }, r, seed: x * 0.37 + up, first: false, back, x: 0, y: 0, lean: 0, nod: 0, vx: 0, vy: 0, vl: 0, vn: 0, out: { x: outX, y: outY },
  });
  const last = end - 186 * k;
  return [one(edge + (last - edge) * 0.24, s.height * 0.35, 172 * k, 1, 40 * k, -60 * k), one(last, s.height * 0.62, 186 * k, 0.7, 60 * k, 60 * k)];
}

/** From the back to the front. */
export function standUp(s: SurfaceScene): Shield[] {
  const k = s.phone ? 0.52 : s.height / 540;
  const edge = wallEdge(s);
  const cx = s.ink.left + s.ink.width / 2;
  const cy = s.ink.top + s.ink.height / 2;
  const big = Math.max(s.ink.width * 0.61, 205 * k);
  // On the still's side no higher than the helmets behind.
  const helmets = s.phone ? s.width + 90 : Math.min(edge, s.still.left + s.still.width * 0.17);
  const at = (x: number, y: number, r: number, outX: number, outY: number, first = false, seed = 0): Shield => ({
    home: { x, y }, r, seed: seed || Math.abs(x * 0.37 + y) + 1, first, x: 0, y: 0, lean: 0, nod: 0, vx: 0, vy: 0, vl: 0, vn: 0, out: { x: outX, y: outY },
  });
  const side = 212 * k;
  const up = 186 * k;
  if (s.phone) {
    // Below the still, no higher than the hands of the men in it.
    const w = s.width / 390;
    const top = s.still.top + s.still.height * 0.5;
    const r = Math.min(132 * w, Math.max(s.ink.width * 0.66, cy - top));
    return [
      at(cx - 6 * w, cy + 196 * w, 118 * w, 0, 90 * w),
      at(cx - 138 * w, top + 112 * w, 96 * w, -120 * w, -40 * w),
      at(cx + 134 * w, top + 108 * w, 96 * w, 120 * w, -40 * w),
      at(cx - 168 * w, cy + 112 * w, 112 * w, -120 * w, 30 * w),
      at(cx + 170 * w, cy + 118 * w, 112 * w, 120 * w, 40 * w),
      at(cx, cy + 6 * w, r, 0, 0, true, 7),
    ];
  }
  if (isLow(s)) {
    const top = s.still.top + s.still.height * 0.4;
    return [
      at(cx - 268 * k, top + 196 * k, 186 * k, -120 * k, 60 * k),
      at(edge - 176 * k, top + 206 * k, 176 * k, 110 * k, 70 * k),
      at(cx - 360 * k, s.height + 40 * k, 190 * k, -90 * k, 60 * k),
      at(cx - 130 * k, s.height + 70 * k, 190 * k, -60 * k, 130 * k),
      at(cx + 150 * k, s.height + 84 * k, 190 * k, 60 * k, 130 * k),
      at(cx - 14 * k, top + 214 * k, 204 * k, 0, 24 * k),
    ];
  }
  const list = [
    ...standBehind(s),
    at(cx + 14 * k, cy - 292 * k, up * 0.95, 0, -170 * k),
    at(cx - 218 * k, cy - 150 * k, up, -190 * k, -110 * k),
    at(Math.min(helmets - up, cx + 214 * k), cy - 176 * k, up, 70 * k, -170 * k),
    at(cx - 264 * k, cy + 126 * k, side, -230 * k, 30 * k),
    at(s.phone ? cx + 262 * k : edge - side, cy + 112 * k, side, 46 * k, 74 * k),
    at(cx, cy + 14 * k, big, 0, 0, true, 7),
  ];
  return list;
}

export class Wall {
  readonly arrows: Arrow[] = [];
  /** 0 locked .. 1 open. */
  open = 0;
  /** A shield has knocked against its neighbours: where, how hard (0..1). */
  clang: ((x: number, y: number, much: number) => void) | null = null;
  /** An arrow struck home. */
  struck: ((x: number, y: number) => void) | null = null;

  constructor(readonly shields: Shield[], private readonly rng: Rng) {}

  /** The foremost shield there; the nearest one when there is none. */
  under(x: number, y: number): number {
    let [best, near] = [0, Infinity];
    for (let i = this.shields.length - 1; i >= 0; i--) {
      const s = this.shields[i];
      const d = Math.hypot(x - s.home.x - s.x, y - s.home.y - s.y) / s.r;
      if (d < 0.97) return i;
      if (d < near) [best, near] = [i, d];
    }
    return best;
  }

  /** Pressed at x, y with this much (rad/s at the rim), and taken along by dx, dy px/s. */
  push(x: number, y: number, much: number, dx = 0, dy = 0): void {
    const i = this.under(x, y);
    const s = this.shields[i];
    const [u, v] = [clamp((x - s.home.x - s.x) / s.r, -1, 1), clamp((y - s.home.y - s.y) / s.r, -1, 1)];
    s.vl += u * much;
    s.vn += v * much;
    s.vx += dx;
    s.vy += dy;
    // The men beside feel it.
    this.shields.forEach((o, j) => {
      if (j === i) return;
      const d = Math.hypot(o.home.x - s.home.x, o.home.y - s.home.y) / (o.r + s.r);
      const k = Math.max(0, 1.05 - d) * 0.5;
      o.vl += u * much * k;
      o.vn += v * much * k;
      o.vx += dx * k;
    });
  }

  shoot(x: number, y: number, after = 0): void {
    const { rng } = this;
    const on = this.under(x, y);
    const s = this.shields[on];
    let [u, v] = [(x - s.home.x - s.x) / s.r, (y - s.home.y - s.y) / s.r];
    const far = Math.hypot(u, v);
    if (far > 0.8) [u, v] = [(u / far) * 0.8, (v / far) * 0.8];
    const [a, b, c] = [between(rng, 0.3, 0.62), -between(rng, 0.5, 0.78), between(rng, 0.62, 0.95)];
    const l = Math.hypot(a, b, c);
    this.arrows.push({ u, v, on, dir: [a / l, b / l, c / l], long: between(rng, 0.88, 1.1), age: -after, loose: null });
    if (this.arrows.length > MOST_ARROWS) this.arrows.shift();
  }

  /** Breaks off what sticks within r of there. */
  sweep(x: number, y: number, r: number, vx: number, vy: number): number {
    let n = 0;
    for (const a of this.arrows) {
      if (a.loose || a.age < FLIGHT) continue;
      const p = this.point(a.on, a.u, a.v);
      if (Math.hypot(p[0] - x, p[1] - y) > r) continue;
      this.drop(a, vx * 0.35, vy * 0.3 - 120);
      n++;
    }
    return n;
  }
  drop(a: Arrow, vx: number, vy: number): void {
    if (a.loose) return;
    const [x, y] = this.point(a.on, a.u, a.v);
    a.loose = { x, y, vx: vx + between(this.rng, -60, 60), vy, turn: Math.atan2(a.dir[1], a.dir[0]), spin: between(this.rng, -7, 7), size: 0.72 };
    a.age = FLIGHT;
  }

  /** A point of a shield (in radii) in the hero: turned and leaning, the dome towards us. */
  point(i: number, u: number, v: number, lift = 0): [number, number, number] {
    const s = this.shields[i];
    const z = 0.2 * Math.max(0, 1 - (u * u + v * v)) + lift;
    const [cl, sl, cn, sn] = [Math.cos(s.lean), Math.sin(s.lean), Math.cos(s.nod), Math.sin(s.nod)];
    // First about the upright axis, then about the level one. A positive lean presses the right side in.
    const [x1, z1] = [u * cl + z * sl, z * cl - u * sl];
    const [y2, z2] = [v * cn + z1 * sn, z1 * cn - v * sn];
    return [s.home.x + s.x + x1 * s.r, s.home.y + s.y + y2 * s.r, z2 * s.r];
  }

  /** True while anything moves. */
  step(dt: number): boolean {
    let moving = false;
    const n = Math.max(1, Math.ceil(dt / 0.009));
    const h = dt / n;
    for (let k = 0; k < n; k++) {
      this.shields.forEach((s, i) => {
        const heavy = s.first ? 0.8 : 1;
        const [tx, ty] = [s.out.x * this.open, s.out.y * this.open];
        const pull = (150 + 18 * (i % 3)) * heavy;
        const slow = 9.5 * heavy;
        const was = Math.hypot(s.x - tx, s.y - ty);
        s.vx += ((tx - s.x) * pull - s.vx * slow) * h;
        s.vy += ((ty - s.y) * pull - s.vy * slow) * h;
        // Opened they turn away from the middle.
        const [tl, tn] = [clamp(-s.out.x / 330, -0.5, 0.5) * this.open, clamp(-s.out.y / 330, -0.5, 0.5) * this.open];
        s.vl += ((tl - s.lean) * pull * 1.15 - s.vl * slow * 0.8) * h;
        s.vn += ((tn - s.nod) * pull * 1.15 - s.vn * slow * 0.8) * h;
        s.vl = clamp(s.vl, -7, 7);
        s.vn = clamp(s.vn, -7, 7);
        s.x += s.vx * h;
        s.y += s.vy * h;
        s.lean = clamp(s.lean + s.vl * h, -0.62, 0.62);
        s.nod = clamp(s.nod + s.vn * h, -0.62, 0.62);
        const now = Math.hypot(s.x - tx, s.y - ty);
        // Home again and still fast: it knocks against the others.
        const speed = Math.hypot(s.vx, s.vy);
        if (was > 3 && now <= 3 && speed > 90) {
          this.clang?.(s.home.x + s.x, s.home.y + s.y, Math.min(1, speed / 600));
          s.vx *= -0.2;
          s.vy *= -0.2;
        }
        if (speed > 2 || now > 0.25 || Math.abs(s.vl) + Math.abs(s.vn) > 0.012 || Math.abs(s.lean - tl) + Math.abs(s.nod - tn) > 0.002) moving = true;
      });
    }
    if (!moving) for (const s of this.shields) if (this.open === 0) s.x = s.y = s.lean = s.nod = s.vx = s.vy = s.vl = s.vn = 0;
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i];
      const was = a.age;
      a.age += dt;
      if (was < FLIGHT && a.age >= FLIGHT && !a.loose) {
        const [x, y] = this.point(a.on, a.u, a.v);
        this.push(x, y, 2.4);
        this.struck?.(x, y);
      }
      if (a.age < FLIGHT + 1.1) moving = true;
      const l = a.loose;
      if (!l) continue;
      moving = true;
      l.vy += 1700 * dt;
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      l.turn += l.spin * dt;
      if (l.y > 1400) this.arrows.splice(i, 1);
    }
    return moving;
  }
}
