/** Hatch light: how the ground moves. Leaves and earth that a hand sweeps away and the wind brings back, knocks, and the light below. */
import type { Player } from "../corn-rows/run-own";
import type { PointerSample } from "../kit";
import { clamp, lerp } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";
import { Timeline, type Go } from "../kit/surface/events";
import type { StrokeStep } from "../kit/surface/hand";
import { COVER, floorAt, growPlants, layEarth, LID, REACH, scatterLeaves, toGround, toScreen, type Frond, type HatchScene, type Leaf, type Root } from "./layout";

const MOST_DUST = 170;
export interface Dust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  /** 1 a crumb of earth, 0 a puff. */
  crumb: number;
}

export class Floor implements Player {
  readonly leaves: Leaf[];
  readonly fronds: Frond[];
  readonly roots: Root[];
  readonly cover: Float32Array<ArrayBuffer>;
  readonly dust: Dust[] = [];
  /** The lamp below 0..1, and who passes under it: -1 to 1, 9 = nobody. */
  lamp = 0;
  pass = 9;
  /** The lid trembles, css px. */
  shake = 0;
  /** A knock runs out from here: x, z in m, its radius, its strength. */
  readonly ring = { x: 0, z: 0, r: 0, much: 0 };
  /** Wind in the ferns. */
  gust = 0;
  /** Its own clock: stands still while nothing moves. */
  air = 0;
  private readonly laid: Float32Array;
  private readonly time = new Timeline();
  private tremble = 0;
  private swept = false;
  private quiet = 0;
  private back = -1;

  constructor(private readonly s: HatchScene, private readonly rng: Rng) {
    this.leaves = scatterLeaves(s, rng);
    ({ fronds: this.fronds, roots: this.roots } = growPlants(s, rng));
    this.cover = layEarth(rng);
    this.laid = this.cover.slice();
  }

  private puff(x: number, z: number, n: number, much: number, vx = 0, vy = 0): void {
    const { rng } = this;
    for (let i = 0; i < n && this.dust.length < MOST_DUST; i++) {
      const at = toScreen(this.s, x + between(rng, -0.05, 0.05), z + between(rng, -0.05, 0.05), floorAt(x, z));
      const crumb = rng() < 0.6 ? 1 : 0;
      const k = at.k / 240;
      this.dust.push({ x: at.x, y: at.y, vx: vx * between(rng, 0.3, 1) + between(rng, -60, 60) * much, vy: vy * 0.4 - between(rng, 40, 190) * much * (crumb ? 1 : 0.35), size: (crumb ? between(rng, 1, 2.6) : between(rng, 9, 24)) * k, life: between(rng, 0.45, 1) * (crumb ? 0.9 : 1.5), crumb });
    }
  }

  private lift(l: Leaf, vx: number, vz: number, vh: number): void {
    l.free = true;
    l.vx += vx;
    l.vz += vz;
    l.vh = Math.max(l.vh, vh);
    l.spin = between(this.rng, -9, 9);
  }

  /** Sweeps round a spot of the ground: `way` in m/s. True if there was something to sweep. */
  private sweep(x: number, z: number, radius: number, much: number, way: { x: number; z: number }): boolean {
    const { cover, rng } = this;
    let took = 0;
    const cell = (2 * REACH * LID) / COVER;
    for (let j = 0; j < COVER; j++) for (let i = 0; i < COVER; i++) {
      const o = j * COVER + i;
      if (!cover[o]) continue;
      const d = Math.hypot((i + 0.5) * cell - REACH * LID - x, (j + 0.5) * cell - REACH * LID - z) / radius;
      if (d >= 1) continue;
      const off = Math.min(cover[o], (1 - d * d) * much);
      cover[o] = cover[o] - off < 0.03 ? 0 : cover[o] - off;
      took += off;
    }
    for (const l of this.leaves) {
      const d = Math.hypot(l.x - x, l.z - z) / (radius * 1.25);
      if (d >= 1 || l.h > 0.4) continue;
      const w = (1 - d * d) * much;
      if (w < 0.08 || rng() > 0.35 + w) continue;
      this.lift(l, way.x * w * between(rng, 0.5, 1.1) + (l.x - x) * 1.5 * w, way.z * w * between(rng, 0.5, 1.1) + (l.z - z) * 1.5 * w, between(rng, 0.8, 1.9) * w);
      took += 0.4;
    }
    if (took > 0.05) {
      this.swept = true;
      this.back = -1;
      this.quiet = 0;
      this.puff(x, z, Math.min(9, Math.ceil(took * 2)), 0.6 + 0.6 * much, way.x * 90, -way.z * 40);
    }
    return took > 0;
  }

  /** A blow on the lid or on the ground. */
  private knock(x: number, z: number, much: number): void {
    const { rng } = this;
    Object.assign(this.ring, { x, z, r: 0.02, much });
    this.tremble = Math.max(this.tremble, 2.2 * much);
    for (const l of this.leaves) {
      const d = Math.hypot(l.x - x, l.z - z);
      if (d < 1.3) this.time.after(d * 0.16, () => !l.free && this.lift(l, (l.x - x) * 0.4 * much, (l.z - z) * 0.4 * much, between(rng, 0.5, 1.15) * much * (1 - d / 1.5)));
    }
    for (let i = 0; i < 14; i++) {
      const a = rng() * 6.28;
      this.puff(Math.cos(a) * LID, Math.sin(a) * LID, 1, 0.6 * much);
    }
  }

  /** From below; and for a moment a little light. */
  private answer(wait: number, times: number, light: number): void {
    for (let i = 0; i < times; i++) this.time.after(wait + i * 0.26, () => this.knock(0, 0, 0.62));
    this.time.over(1.5, (q) => (this.lamp = q < 1 ? light * Math.sin(Math.PI * q) ** 0.8 : 0), wait + 0.1);
  }

  click(go: Go, x: number, y: number): void {
    const at = toGround(this.s, x, y);
    const hit = Math.hypot(at.x, at.z) < LID * 1.6 ? at : { x: 0, z: 0 };
    this.time.clear();
    this.lamp = 0;
    this.pass = 9;
    this.sweep(hit.x, hit.z, 0.26, 0.7, { x: 0, z: 0 });
    this.knock(hit.x, hit.z, 1);
    if (go === 1) this.answer(0.95, 2, 0.2);
    else if (go === 2) {
      // Hard enough that everything on the lid slides off.
      this.time.over(0.5, (q) => this.cover.forEach((v, o) => (this.cover[o] = v * (1 - q * 0.35) < 0.03 ? 0 : v * (1 - q * 0.35))), 0.05);
      this.sweep(0, 0, LID * 1.25, 1, { x: 0.9, z: -0.5 });
      this.answer(1.05, 3, 0.36);
    } else {
      const ease = (q: number) => q * q * (3 - 2 * q);
      this.sweep(0.1, -0.08, LID * 0.8, 0.55, { x: 0.5, z: -0.4 });
      // A lamp that has not been on for a long time: a glimmer, then it is there.
      this.time.over(0.4, (q) => (this.lamp = 0.24 * Math.sin(Math.PI * q)), 0.5);
      this.time.over(0.9, (q) => (this.lamp = Math.max(this.lamp, ease(q))), 1.15);
      this.time.over(1.7, (q) => (this.pass = q < 1 ? lerp(-1.25, 1.25, q) : 9), 3);
      this.time.over(0.75, (q) => (this.lamp = q < 1 ? 1 - ease(q) : 0), 5.7);
    }
  }

  stroke({ from, to, speed }: StrokeStep): void {
    const n = Math.min(8, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 26));
    const [a, b] = [toGround(this.s, from.x, from.y), toGround(this.s, to.x, to.y)];
    if (to.y < this.s.ground - 60) {
      this.gust = Math.min(1, this.gust + speed / 9000);
      return;
    }
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const v = clamp(speed / 700, 0.5, 2.6);
    const way = { x: ((b.x - a.x) / l) * v, z: ((b.z - a.z) / l) * v };
    for (let i = 1; i <= n; i++) this.sweep(lerp(a.x, b.x, i / n), lerp(a.z, b.z, i / n), 0.2 + 0.05 * v, 0.95, way);
    this.gust = Math.min(1, this.gust + speed / 14000);
  }

  hover(p: PointerSample): boolean {
    const speed = Math.hypot(p.vx, p.vy);
    if (speed < 60 || p.y < this.s.ground || p.y > this.s.height) return false;
    const at = toGround(this.s, p.x, p.y);
    const much = clamp(speed / 2600, 0.05, 0.45);
    this.gust = Math.min(0.5, this.gust + speed / 60000);
    return this.sweep(at.x, at.z, 0.15, much, { x: (p.vx / speed) * much * 2.4, z: (-p.vy / speed) * much * 2 }) || this.gust > 0.02;
  }

  alone(turn: number): void {
    // A leaf comes down on the glass; then, far below, something stirs.
    const l = this.leaves[(turn * 7) % this.leaves.length];
    const x = LID * between(this.rng, -0.2, 0.3);
    Object.assign(l, { x: x - 0.7, z: 0.12, h: 1.5, size: 0.12, vx: 0.4, vz: -0.08, vh: -0.2, spin: 3, free: true, home: { x, z: -0.08, yaw: l.yaw } });
    this.gust = 0.45;
    this.answer(2.5, turn % 2 ? 1 : 2, 0.17);
  }

  step(dt: number, clock: number): boolean {
    this.time.step(clock);
    this.air += dt;
    const { rng, ring, s } = this;
    let moves = this.lamp > 0 || this.time.next() < Infinity;

    this.tremble *= Math.exp(-dt * 5.5);
    if (this.tremble < 0.05) this.tremble = 0;
    this.shake = this.tremble * Math.sin(this.air * 74);
    this.gust *= Math.exp(-dt * 0.9);
    if (this.gust < 0.012) this.gust = 0;
    if (ring.much) {
      ring.r += dt * 2.3;
      ring.much *= Math.exp(-dt * 2.4);
      if (ring.much < 0.03) ring.much = 0;
    }
    if (this.tremble || this.gust || ring.much) moves = true;

    for (const l of this.leaves) {
      if (!l.free) continue;
      moves = true;
      // It sails: slow to fall, swings from side to side.
      l.vh = Math.max(l.vh - 5.2 * dt, -0.72);
      const drag = Math.exp(-dt * 1.7);
      l.vx *= drag;
      l.vz *= drag;
      const sway = l.h > 0.12 ? Math.sin(this.air * 4.3 + l.tone * 40) : 0;
      l.x += (l.vx + sway * 0.34) * dt;
      l.z += l.vz * dt;
      l.h += l.vh * dt;
      l.yaw += l.spin * 0.35 * dt;
      l.pitch = 0.75 * Math.sin(this.air * 4.3 + l.tone * 40 + 1.2) * Math.min(1, l.h * 6);
      l.roll = 0.6 * Math.sin(this.air * 3.1 + l.tone * 70) * Math.min(1, l.h * 6);
      const floor = floorAt(l.x, l.z) + 0.004;
      if (l.h <= floor && l.vh < 0) {
        Object.assign(l, { h: floor, vx: 0, vz: 0, vh: 0, free: false, pitch: between(rng, -0.25, 0.25), roll: between(rng, -0.3, 0.3) });
      }
    }

    // After a while the wind brings earth and leaves back.
    if (this.swept) {
      moves = true;
      this.quiet += dt;
      if (this.back < 0 && this.quiet > 5 && this.lamp === 0) {
        this.back = 0;
        this.gust = Math.max(this.gust, 0.55);
        this.leaves.forEach((l) => {
          const [dx, dz] = [l.home.x - l.x, l.home.z - l.z];
          if (Math.hypot(dx, dz) > 0.03) this.time.after(rng() * 1.1, () => this.lift(l, dx * 1.75, dz * 1.75, between(rng, 0.7, 1.2)));
        });
      }
      if (this.back >= 0) {
        this.back = Math.min(1, this.back + dt / 2.6);
        const e = 1 - Math.exp(-dt * 1.9);
        this.cover.forEach((v, o) => (this.cover[o] = this.back < 1 ? lerp(v, this.laid[o], e) : this.laid[o]));
        if (this.back === 1) {
          this.swept = false;
          this.back = -1;
        }
      }
    }

    for (const d of this.dust) {
      d.life -= dt;
      d.vy += (d.crumb ? 760 : -8) * dt;
      d.vx *= Math.exp(-dt * (d.crumb ? 0.6 : 2.6));
      if (!d.crumb) d.vy *= Math.exp(-dt * 2.6);
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (!d.crumb) d.size += 16 * dt;
    }
    for (let i = this.dust.length - 1; i >= 0; i--) if (this.dust[i].life <= 0 || this.dust[i].y > s.height) this.dust.splice(i, 1);
    return moves || this.dust.length > 0;
  }
}

/** How much earth lies on the lid, 0..1 (for tests). */
export const earthOn = (f: Floor): number => f.cover.reduce((a, b) => a + b, 0) / f.cover.length;
