/**
 * Pure: the loose yarn. A rope in space (x along the title, h over the ground, d towards us) that hangs, slides, keeps
 * the curls it had as stitches and lies down in loops. Node 0 is its free end (or where a pulled loop is held in the
 * wool), the last node sits in the stitch that opens next; there it gets longer and shorter.
 */
import { FOOT } from "./stage";

/** Length between two nodes, and the most nodes. */
export const LINK = 3.2;
export const NODES = 700;
/** How the ground is seen: units of page per unit of depth. */
export const TILT = 0.5;
const STEP = 1 / 120;
/** Wool is light: the air holds it back above this many units a step. */
const FAST = 2.6;

export interface Spot {
  x: number;
  h: number;
  d: number;
}
export const pageY = (h: number, d: number): number => FOOT + d * TILT - h;

export class Thread {
  readonly x = new Float32Array(NODES);
  readonly h = new Float32Array(NODES);
  readonly d = new Float32Array(NODES);
  readonly tint = new Float32Array(NODES);
  private readonly px = new Float32Array(NODES);
  private readonly ph = new Float32Array(NODES);
  private readonly pd = new Float32Array(NODES);
  private readonly calm = new Uint8Array(NODES);
  private readonly heap: Uint8Array;
  private readonly wide: number;
  n = 0;
  /** Rest length of the last link. */
  short = LINK;
  exit: Spot;
  /** Set for a loop: where its other end is held. */
  root: Spot | null = null;
  hand: Spot | null = null;
  /** Which node the hand has. */
  held = 0;
  /** Friction on the ground: less while the wool runs home. */
  slip = false;
  /** 1: no more swinging, it only sinks to where it lies. */
  still = 0;
  private clock = 0;
  private spin: number;
  /** Speed of the fastest node, units a second. */
  pace = 0;

  constructor(exit: Spot, readonly room: { left: number; right: number; deep: number }, private readonly push: ((x: number, y: number) => number) | null = null, seed = 0) {
    this.exit = { ...exit };
    this.wide = Math.ceil((room.right - room.left) / 4) + 2;
    this.heap = new Uint8Array(this.wide * 12);
    this.spin = seed;
  }

  get long(): number {
    return this.n < 2 ? 0 : (this.n - 2) * LINK + this.short;
  }
  put(i: number, s: Spot, vx = 0, vh = 0, vd = 0): void {
    [this.x[i], this.h[i], this.d[i]] = [s.x, s.h, s.d];
    [this.px[i], this.ph[i], this.pd[i]] = [s.x - vx * STEP, s.h - vh * STEP, s.d - vd * STEP];
    this.calm[i] = 0;
  }
  /** More yarn comes out of the stitch. */
  feed(length: number, tint: number): void {
    if (this.n === 0) {
      this.put(0, this.root ?? this.exit);
      this.put(1, this.exit);
      this.tint[0] = this.tint[1] = tint;
      this.n = 2;
      this.short = 0.4;
    }
    this.short += length;
    while (this.short > LINK && this.n < NODES) {
      this.short -= LINK;
      const a = this.n - 1;
      // It leaves the stitch in the curl it had there.
      const t = this.n * 1.9 + this.spin;
      this.put(a, { x: this.exit.x + Math.cos(t) * 1.3, h: this.exit.h + 0.5, d: this.exit.d + 1.2 + Math.sin(t) }, Math.cos(t) * 22, 12, 30);
      this.put(this.n, this.exit);
      this.tint[a] = this.tint[this.n] = tint;
      this.n++;
    }
  }
  /** Yarn goes back into the stitch. */
  reel(length: number): void {
    this.short -= length;
    while (this.short <= 0.05 && this.n > 2) {
      this.n--;
      this.short += LINK;
      this.put(this.n - 1, this.exit);
    }
    this.short = Math.max(0.05, this.short);
  }
  wake(): void {
    this.calm.fill(0);
  }

  private pull(i: number, j: number, rest: number, wi: number, wj: number): void {
    const { x, h, d } = this;
    const ax = x[j] - x[i];
    const ah = h[j] - h[i];
    const ad = d[j] - d[i];
    const far = Math.sqrt(ax * ax + ah * ah + ad * ad) + 1e-6;
    // A thread pulls more than it pushes.
    const off = (far - rest) / far;
    const k = (off > 0 ? off : off * 0.7) / (wi + wj);
    if (off > 0.06) this.calm[i] = this.calm[j] = 0;
    x[i] += ax * k * wi;
    h[i] += ah * k * wi;
    d[i] += ad * k * wi;
    x[j] -= ax * k * wj;
    h[j] -= ah * k * wj;
    d[j] -= ad * k * wj;
  }
  /** Never further from `s` than the yarn between allows. */
  private leash(i: number, s: Spot, most: number): void {
    const ax = this.x[i] - s.x;
    const ah = this.h[i] - s.h;
    const ad = this.d[i] - s.d;
    const far2 = ax * ax + ah * ah + ad * ad;
    if (far2 <= most * most) return;
    const k = most / Math.sqrt(far2);
    this.x[i] = s.x + ax * k;
    this.h[i] = s.h + ah * k;
    this.d[i] = s.d + ad * k;
    this.calm[i] = 0;
  }

  private once(): void {
    const { x, h, d, px, ph, pd, calm, n, room } = this;
    const last = n - 1;
    const held = this.hand ? this.held : -1;
    const drag = this.slip ? 0.93 : 0.55;
    const live = 1 - this.still;
    let fastest = 0;
    for (let i = 0; i < last; i++) {
      if (calm[i] > 40 || i === held || (i === 0 && this.root)) continue;
      const low = h[i] <= 0.9 + this.floor(x[i], d[i]);
      const keep = (low ? drag : 0.968) * live;
      let vx = (x[i] - px[i]) * keep;
      let vh = (h[i] - ph[i]) * (low ? 0.7 : 0.988) * live;
      let vd = (d[i] - pd[i]) * keep;
      let v = Math.abs(vx) + Math.abs(vh) + Math.abs(vd);
      if (v > FAST) {
        vx *= FAST / v;
        vh *= FAST / v;
        vd *= FAST / v;
        v = FAST;
      }
      fastest = Math.max(fastest, v);
      calm[i] = v < 0.012 ? Math.min(60, calm[i] + 1) : 0;
      px[i] = x[i];
      ph[i] = h[i];
      pd[i] = d[i];
      x[i] += vx;
      h[i] += vh - 900 * STEP * STEP;
      d[i] += vd + (h[i] > 3 ? (room.deep - d[i]) * 0.0006 : 0);
      if (this.push && h[i] > 1) {
        const p = this.push(x[i], pageY(h[i], d[i]));
        if (p) x[i] += p;
      }
    }
    // The curl of the stitches: every node wants to lie a little beside the middle of its neighbours, always turning on.
    for (let i = 1; i < last; i++) {
      if (calm[i] > 40 || i === held) continue;
      const turn = i * 0.37 + 1.6 * Math.sin(i * 0.09 + this.spin) + this.spin;
      const wx = (x[i - 1] + x[i + 1]) / 2 + Math.cos(turn) * 0.62 - x[i];
      const wd = (d[i - 1] + d[i + 1]) / 2 + Math.sin(turn) * 0.62 - d[i];
      const wh = (h[i - 1] + h[i + 1]) / 2 - h[i];
      x[i] += wx * 0.32;
      d[i] += wd * 0.32;
      h[i] += wh * 0.3;
    }
    for (let k = 0; k < 7; k++) {
      this.pin();
      const up = k % 2 === 0;
      for (let q = 0; q < last; q++) {
        const i = up ? last - 1 - q : q;
        if (calm[i] > 40 && calm[i + 1] > 40) {
          // Two that lie still: only a real pull wakes them.
          const far = (x[i + 1] - x[i]) ** 2 + (h[i + 1] - h[i]) ** 2 + (d[i + 1] - d[i]) ** 2;
          if (far < (LINK * 1.08) ** 2) continue;
        }
        const a = i === held || (i === 0 && this.root) ? 0 : 1;
        const b = i + 1 === last || i + 1 === held ? 0 : 1;
        if (a + b > 0) this.pull(i, i + 1, i === last - 1 ? this.short : LINK, a, b);
      }
    }
    // However hard the hand pulls, the yarn is no longer than it is.
    if (this.hand) for (let i = 0; i < last; i++) if (calm[i] <= 40 && i !== held) this.leash(i, this.hand, Math.abs(i - this.held) * LINK * 1.02);
    for (let i = 0; i < last; i++) {
      if (calm[i] > 40) continue;
      this.leash(i, this.exit, ((last - 1 - i) * LINK + this.short) * 1.02);
      if (this.root && i) this.leash(i, this.root, i * LINK * 1.02);
      const ground = this.floor(x[i], d[i]);
      if (h[i] < ground) h[i] = Math.max(0, Math.min(ground, h[i] + 0.9));
      if (d[i] < 1) d[i] = 1;
      else if (d[i] > room.deep / TILT) d[i] = room.deep / TILT;
      if (x[i] < room.left) x[i] = room.left;
      else if (x[i] > room.right) x[i] = room.right;
    }
    this.pin();
    this.pace = fastest / STEP;
  }
  private pin(): void {
    this.fix(this.n - 1, this.exit);
    if (this.root) this.fix(0, this.root);
    if (this.hand) this.fix(this.held, this.hand);
  }
  private fix(i: number, s: Spot): void {
    this.x[i] = s.x;
    this.h[i] = s.h;
    this.d[i] = s.d;
  }
  private cell(x: number, d: number): number {
    return Math.max(0, Math.min(11, Math.floor(d / 3.4))) * this.wide + Math.max(0, Math.min(this.wide - 1, Math.floor((x - this.room.left) / 4)));
  }
  /** Yarn lies on yarn. */
  private floor(x: number, d: number): number {
    return Math.min(17, Math.max(0, this.heap[this.cell(x, d)] - 1) * 0.95);
  }

  step(dt: number): void {
    if (this.n < 2) return;
    this.heap.fill(0);
    for (let i = 0; i < this.n; i++) if (this.h[i] < 20) this.heap[this.cell(this.x[i], this.d[i])]++;
    this.clock = Math.min(this.clock + dt, STEP * 4);
    while (this.clock >= STEP) {
      this.clock -= STEP;
      this.once();
    }
  }
  /** Distance on the page from a point to the nearest part of the yarn, and to its end. */
  near(x: number, y: number): { yarn: number; end: number } {
    let yarn = Infinity;
    for (let i = 0; i < this.n; i++) yarn = Math.min(yarn, Math.hypot(this.x[i] - x, pageY(this.h[i], this.d[i]) - y));
    return { yarn, end: this.n ? Math.hypot(this.x[0] - x, pageY(this.h[0], this.d[0]) - y) : Infinity };
  }
}
/** A place on the page as a place in space: over the ground line in front of the letters, below it on the ground. */
export function spotAt(x: number, y: number, deep: number): Spot {
  const low = Math.max(0, y - FOOT - 2) / TILT;
  const d = Math.min(deep / TILT, 5 + low);
  return { x, d, h: Math.max(0.4, FOOT + d * TILT - y) };
}
