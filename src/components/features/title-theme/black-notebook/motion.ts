/** How the notebook and the apple move (pure): springs with a floor, leaves that fly over, an apple that rolls home. */
import type { Vec3 } from "../kit/mesh/mesh";
import { FLAT, LEAVES, type Bend } from "./pages";

/** So far a board lies open. */
export const WIDE_OPEN = 2.96;

/** Something lifted that falls back on its place and may bounce there. */
export class Lift {
  x = 0;
  v = 0;
  goal = 0;
  /** How hard it came down in this step, rad/s. */
  hit = 0;
  step(dt: number): boolean {
    this.hit = 0;
    this.v += ((this.goal - this.x) * 46 - this.v * 5.6 - (this.goal < 0.01 ? 2.4 : 0)) * dt;
    this.x += this.v * dt;
    if (this.x > 0.82) {
      this.x = 0.82;
      this.v = Math.min(0, this.v);
    }
    if (this.x < 0) {
      this.hit = -this.v;
      this.x = 0;
      this.v = this.hit > 0.7 ? this.hit * 0.24 : 0;
    }
    return this.x > 0 || this.v !== 0 || this.goal > 0;
  }
}

const ease = (t: number) => t * t * (3 - 2 * t);

interface Flight {
  age: number;
  long: number;
  /** 1: over to the left, -1: back. */
  way: 1 | -1;
}

/** The loose leaves. Each lies in the block (null), is held up with the board, or flies over. */
export class Flock {
  private flights: (Flight | null)[] = Array.from({ length: LEAVES }, () => null);
  private wait: { in: number; long: number; way: 1 | -1 }[] = [];
  private next = 0;
  private clock = 0;
  /** Leaves that went over since the start. */
  turned = 0;

  send(way: 1 | -1, long: number, wait = 0): void {
    this.wait.push({ in: wait, long, way });
  }
  drop(): void {
    this.wait = [];
  }
  step(dt: number): boolean {
    this.clock += dt;
    for (const w of this.wait) w.in -= dt;
    for (const w of this.wait.filter((v) => v.in <= 0)) {
      // The one that has flown longest is the one that is nearly down.
      for (let i = 0; i < LEAVES && this.flights[this.next]; i++) this.next = (this.next + 1) % LEAVES;
      this.flights[this.next] = { age: 0, long: w.long, way: w.way };
      this.next = (this.next + 1) % LEAVES;
      this.turned++;
    }
    this.wait = this.wait.filter((v) => v.in > 0);
    this.flights = this.flights.map((f) => {
      if (!f) return null;
      f.age += dt;
      return f.age < f.long ? f : null;
    });
    return this.wait.length > 0 || this.flights.some((f) => f !== null);
  }
  /** `lift`: how far the board is held up; the leaves near it go with it, each less than the one above. `roof`: how far the board is open, no leaf gets past it. */
  bends(lift: number, pin: number, flutter: number, roof: number): (Bend | null)[] {
    return this.flights.map((f, i) => {
      if (f && roof < 0.05) return null;
      if (f) {
        const t = f.age / f.long;
        const p = f.way > 0 ? ease(t) : 1 - ease(t);
        const speed = ((6 * t * (1 - t)) / f.long) * WIDE_OPEN * f.way;
        const bow = Math.sin(Math.PI * t);
        const open = Math.min(WIDE_OPEN * p + 0.03 * bow, roof * 0.97);
        // Close under the board it has no room to bend.
        const room = Math.min(1, (roof - open) / 0.5 + (roof > WIDE_OPEN - 0.05 ? 1 : 0));
        return { open, lag: room * Math.max(-1.5, Math.min(1.5, -speed * 0.13)), lift: 0, pin: 0, twist: 0.3 * bow * f.way + 0.05 * Math.sin(i * 2.4) * bow };
      }
      const share = ((i + 0.55) / LEAVES) ** 1.5 * 0.9;
      const up = lift * share + (lift > 0.03 ? flutter * 0.05 * share * Math.sin(this.clock * 23 + i * 1.9) : 0);
      return up > 0.006 ? { ...FLAT, lift: up, pin } : null;
    });
  }
}

/** px/s² on the drawing. */
const FALL = 2900;

/** The apple on its corner: pushed it rolls and comes home; thrown it flies up and falls back on the same place. */
export class Roll {
  /** From its place, along the head and along the spine, px. */
  a = 0;
  b = 0;
  va = 0;
  vb = 0;
  /** Over the board, px, and its speed. */
  up = 0;
  vu = 0;
  /** Stays away above the page until it is let go. */
  held = false;
  /** Turned about its own stem. */
  turn = 0;
  hit = 0;
  constructor(private k: number, private far: number) {}
  push(va: number, vb: number): void {
    // Not so far that it lies on the title.
    const most = 380 * this.k;
    this.va = Math.max(-most, Math.min(most, this.va + va));
    this.vb = Math.max(-most * 0.45, Math.min(most * 0.45, this.vb + vb));
  }
  /** Up and out of the picture; it stays there until it is let go. */
  toss(): void {
    this.vu = Math.sqrt(2 * FALL * this.k * this.far * 1.35);
    this.held = true;
  }
  step(dt: number): boolean {
    this.hit = 0;
    const { k, far } = this;
    if (this.up > 0 || this.vu > 0) {
      this.up += this.vu * dt;
      this.vu -= FALL * k * dt;
      if (this.held && this.up > far) {
        this.up = far;
        this.vu = 0;
        return false;
      }
      if (this.up <= 0) {
        this.hit = -this.vu;
        this.up = 0;
        this.vu = this.hit > 160 * k ? this.hit * 0.24 : 0;
        if (this.vu) this.push((this.a > 0 ? -1 : 1) * 26 * k, 34 * k);
      }
      return true;
    }
    // It rocks home on its shoulders. The board's edge is near on the right.
    const stiff = this.a > 20 * k ? 90 : 30;
    this.va += (-stiff * this.a - 4.2 * this.va) * dt;
    this.vb += (-30 * this.b - 4.2 * this.vb) * dt;
    this.a = Math.max(-72 * k, Math.min(42 * k, this.a + this.va * dt));
    this.b = Math.max(-34 * k, Math.min(26 * k, this.b + this.vb * dt));
    if (Math.hypot(this.a, this.b) < 0.12 && Math.hypot(this.va, this.vb) < 1.5) this.a = this.b = this.va = this.vb = 0;
    return this.a !== 0 || this.b !== 0 || this.va !== 0 || this.vb !== 0;
  }
  letGo(): void {
    this.held = false;
  }
}

export interface Mote {
  at: [number, number, number];
  v: [number, number, number];
  size: number;
  age: number;
  life: number;
  /** 0 dust, 1 a breath of dust, 2 juice, 3 a crumb of apple. */
  kind: 0 | 1 | 2 | 3;
  tint: number;
}

export function fall(list: readonly Mote[], dt: number, down: Vec3, k: number): Mote[] {
  return list.filter((m) => {
    m.age += dt;
    if (m.age < 0) return true;
    const heavy = m.kind > 1;
    const slow = Math.exp(-dt * (heavy ? 0.9 : 3.1));
    for (const i of [0, 1, 2] as const) {
      m.v[i] = m.v[i] * slow + down[i] * (heavy ? 1500 : 26) * k * dt;
      m.at[i] += m.v[i] * dt;
    }
    if (m.kind === 1) m.size += 44 * k * dt;
    return m.age < m.life;
  });
}
