/** How the trident hangs in the water (pure): slow, heavy, held at its far end; it turns its points to the hand, thrusts, and stands up when it calls. */
import { clamp } from "../kit/geometry";
import type { Spot } from "./shape";

/** Where it is at rest on this page. */
export interface Seat {
  /** Css px the boss stands at, and how long one unit (boss to middle point) is. */
  x: number;
  y: number;
  unit: number;
  /** How it leans at rest: to the left, towards us, turned about itself. */
  lean: number;
  tip: number;
  turn: number;
  /** The eye: over which point it looks, and from how far, css px. */
  eye: readonly [x: number, y: number, far: number];
  /** How far the points may swing to the left and to the right. */
  swing: readonly [left: number, right: number];
  /** Where the boss stands when it calls, and how much of its size it has there. */
  upright: readonly [x: number, y: number, size: number];
}

/** The place of the shaft the water holds, below the boss. */
const HELD = -1.75;
/** A heavy thing in water: slow, and it goes over the mark once. */
const PULL = 5.6;
const DRAG = 2.3;

export type Turn = readonly [number, number, number, number, number, number, number, number, number];

/** Object space (y up to the points) to the page (right, down, to us), without size: columns. */
export function turnOf(lean: number, tip: number, spin: number): Turn {
  const [cl, sl, ct, st, cs, ss] = [Math.cos(lean), Math.sin(lean), Math.cos(tip), Math.sin(tip), Math.cos(spin), Math.sin(spin)];
  // Spin about the shaft, tip towards us, lean to the left; then down is down.
  const col = (x: number, y: number, z: number): Spot => {
    const [x1, z1] = [x * cs + z * ss, -x * ss + z * cs];
    const [y2, z2] = [y * ct - z1 * st, y * st + z1 * ct];
    return [x1 * cl - y2 * sl, -(x1 * sl + y2 * cl), z2];
  };
  return [...col(1, 0, 0), ...col(0, 1, 0), ...col(0, 0, 1)] as unknown as Turn;
}

export class Pose {
  lean = 0;
  tip = 0;
  spin = 0;
  /** Along the shaft, in units: the thrust. */
  push = 0;
  /** 0 hanging .. 1 standing upright and calling. */
  call = 0;
  /** Extra turn about itself, radians. */
  whirl = 0;
  /** What it reaches for, away from rest. */
  readonly goal = { lean: 0, tip: 0, spin: 0 };
  private vl = 0;
  private vt = 0;
  private vs = 0;

  constructor(readonly seat: Seat) {}

  /** Turns the points to a place on the page. */
  aim(x: number, y: number, much: number): void {
    const s = this.seat;
    const held = this.at([0, HELD, 0], true);
    const wish = Math.atan2(held[0] - x, Math.max(40, held[1] - y)) - s.lean;
    this.goal.lean = clamp(wish * much, -s.swing[1], s.swing[0]);
    this.goal.tip = clamp((y - s.y) / 900, -0.2, 0.24) * much;
    this.goal.spin = clamp((x - s.x) / 700, -0.5, 0.5) * much;
  }
  rest(): void {
    this.goal.lean = this.goal.tip = this.goal.spin = 0;
  }
  /** The hand pulls water along: px and px/s. Near the points it has the longest lever. */
  pull(x: number, y: number, vx: number, vy: number): void {
    const near = Math.exp(-(((x - this.seat.x) / (this.seat.unit * 1.7)) ** 2) - ((y - this.seat.y) / (this.seat.unit * 1.7)) ** 2);
    const k = near / (this.seat.unit * 60);
    this.vl = clamp(this.vl - vx * k * 0.5, -1.5, 1.5);
    this.vt = clamp(this.vt + vy * k * 0.35, -1, 1);
    this.vs = clamp(this.vs + (vx - vy * 0.4) * k * 1.1, -2.6, 2.6);
  }

  step(dt: number): boolean {
    const pull = (v: number, at: number, goal: number, hard: number) => v + ((goal - at) * hard - v * DRAG) * dt;
    this.vl = pull(this.vl, this.lean, this.goal.lean, PULL);
    this.vt = pull(this.vt, this.tip, this.goal.tip, PULL);
    this.vs = pull(this.vs, this.spin, this.goal.spin, PULL * 0.8);
    this.lean += this.vl * dt;
    this.tip += this.vt * dt;
    this.spin += this.vs * dt;
    const away = Math.abs(this.lean - this.goal.lean) + Math.abs(this.tip - this.goal.tip) + Math.abs(this.spin - this.goal.spin) * 0.5;
    if (away + (Math.abs(this.vl) + Math.abs(this.vt) + Math.abs(this.vs)) * 0.5 > 0.0035) return true;
    this.vl = this.vt = this.vs = 0;
    return false;
  }

  /** Its turning now. */
  turn(): Turn {
    const s = this.seat;
    const c = this.call;
    return turnOf(s.lean * (1 - c) + this.lean * (1 - 0.8 * c), s.tip * (1 - 0.8 * c) + this.tip, s.turn * (1 - c) + this.spin + this.whirl);
  }
  get unit(): number {
    return this.seat.unit * (1 + (this.seat.upright[2] - 1) * this.call);
  }
  /** Where the boss is, css px and towards us: the far end is held, so the head swings about it. */
  home(turn = this.turn()): Spot {
    const { seat: s, call: c, unit } = this;
    const still = turnOf(s.lean, s.tip, 0);
    // The more upright it stands, the deeper it sinks: its points stay in the picture.
    const slide = (still[4] - turn[4]) * -2.5;
    return [0, 1, 2].map((i) => {
      const swung = [s.x, s.y, 0][i] + ((still[3 + i] - turn[3 + i]) * HELD + turn[3 + i] * slide) * s.unit;
      return swung + ([s.upright[0], s.upright[1], 0][i] - swung) * c + turn[3 + i] * this.push * unit;
    }) as unknown as Spot;
  }
  /** A place of its own on the page: x, y as seen, and how near. */
  at(p: Spot, resting = false): Spot {
    const s = this.seat;
    const t = resting ? turnOf(s.lean, s.tip, 0) : this.turn();
    const h = resting ? ([s.x, s.y, 0] as const) : this.home(t);
    const w = [0, 1, 2].map((i) => h[i] + (t[i] * p[0] + t[3 + i] * p[1] + t[6 + i] * p[2]) * (resting ? s.unit : this.unit));
    return seenFrom(s.eye, w as unknown as Spot);
  }
  /** The same, not yet seen through the eye. */
  world(p: Spot): Spot {
    const [t, h, u] = [this.turn(), this.home(), this.unit];
    return [0, 1, 2].map((i) => h[i] + (t[i] * p[0] + t[3 + i] * p[1] + t[6 + i] * p[2]) * u) as unknown as Spot;
  }
}

export function seenFrom(eye: Seat["eye"], w: Spot): Spot {
  const k = eye[2] / Math.max(60, eye[2] - w[2]);
  return [eye[0] + (w[0] - eye[0]) * k, eye[1] + (w[1] - eye[1]) * k, w[2]];
}

/** How far it draws back and shoots out, and when it hits, as a share of its time. */
const [BACK, OUT] = [0.34, 0.13];
export const HIT = 0.215;
/** The thrust over its time 0..1: draws back, shoots out, is held by the water, comes home. */
export function thrust(k: number): number {
  if (k <= 0 || k >= 1) return 0;
  if (k < 0.16) return -BACK * Math.sin((k / 0.16) * Math.PI * 0.5);
  if (k < HIT) return -BACK + (BACK + OUT) * ((k - 0.16) / (HIT - 0.16)) ** 1.6;
  const out = (k - HIT) / (1 - HIT);
  return OUT * (1 - out) ** 2 * (1 + 2 * out);
}
