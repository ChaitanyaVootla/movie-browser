/** Arrow: how bow, string and arrows stand to the eye, and how they are drawn, let go and laid on again. Pure. Lengths of the bow are mm. */
import { clamp } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface/measure";

export type V3 = readonly [x: number, y: number, z: number];
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => {
  const n = Math.hypot(...a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** How far the nock comes back at full draw. */
export const DRAW = 40;
/** Half the string. */
export const HALF = 420;

export interface Stand {
  /** The eye: over which point, how far. */
  eye: V3;
  /** The nock at rest, in space. */
  nock: V3;
  /** Along the arrow, up the bow, to its left. */
  along: V3;
  up: V3;
  side: V3;
  /** Css px of one mm where the depth is 0. */
  mm: number;
  /** Where arrows go: the point they shrink into. */
  far: readonly [number, number];
  /** 1 on the desktop. */
  size: number;
}

/** From where the nock is seen, where the arrow points and how big it all is. */
function stand(nockAt: readonly [number, number], far: readonly [number, number], over: readonly [number, number], size: number, cant: number): Stand {
  const deep = 1000 * size;
  const k = 0.78;
  const nock: V3 = [over[0] + (nockAt[0] - over[0]) * k, over[1] + (nockAt[1] - over[1]) * k, deep * (1 - k)];
  const along = unit([(far[0] - over[0]) / deep, (far[1] - over[1]) / deep, -1]);
  const lean: V3 = [-Math.sin(cant), -Math.cos(cant), 0];
  const up = unit(add(lean, along, -dot(lean, along)));
  const side = cross(along, up);
  return { eye: [over[0], over[1], deep], nock, along, up, side: side[2] < 0 ? [-side[0], -side[1], -side[2]] : side, mm: 4.15 * size, far, size };
}

export function standOf(s: SurfaceScene): Stand {
  const { width: w, height: h, still } = s;
  if (s.phone) {
    const k = w / 390;
    return stand([196 * k, 104 * k], [-4 * k, 34 * k], [230 * k, 110 * k], 0.41 * k, 0.32);
  }
  if (still.left < 80) return stand([w * 0.392, h * 0.375], [-w * 0.16, h * 0.13], [w * 0.55, h * 0.4], h / 700, 0.32);
  const k = still.width / 960;
  const x = (v: number) => (v < 480 ? (v / 480) * still.left : still.left + (v - 480) * k);
  return stand([x(846), h * 0.57], [x(10), h * 0.2], [x(700), h * 0.46], Math.min(k, h / 540), 0.33);
}

export const seenFrom = (s: Stand) => (p: V3): readonly [number, number] => {
  const k = s.eye[2] / Math.max(1, s.eye[2] - p[2]);
  return [s.eye[0] + (p[0] - s.eye[0]) * k, s.eye[1] + (p[1] - s.eye[1]) * k];
};

export interface Arrow {
  /** Seconds since it left; -1: it lies on the string. */
  gone: number;
  /** 0..1: how far it is from being laid on. */
  away: number;
  /** Its place on the string, mm up, and how much it turns off there. */
  up: number;
  turn: number;
  power: number;
  hit: boolean;
}
const laid = (up = 0, turn = 0, away = 0): Arrow => ({ gone: -1, away, up, turn, power: 1, hit: false });

/** Seconds from the string to where it hits. */
export const FLIGHT = 0.42;

/** The string under the hand: drawn, let go, humming; and the arrows. */
export class Bow {
  pull = 0;
  /** Where it is drawn to. */
  to = 0;
  hum = 0;
  phase = 0;
  arrows: Arrow[] = [laid()];
  /** It is let go as soon as it is drawn. */
  private letGo = false;
  private slow = 14;
  private wait = -1;
  private clock = 0;

  constructor(private readonly on: { shot(power: number, many: number): void; hit(a: Arrow): void; laid(): void }) {}

  get ready(): boolean {
    return this.arrows.some((a) => a.gone < 0 && a.away < 0.35);
  }

  /** Draws to a place, so quickly. */
  draw(to: number, slow = 14): void {
    [this.to, this.slow, this.letGo] = [clamp(to, 0, 1.12), slow, false];
  }
  loose(): void {
    if (this.to > 0) this.letGo = true;
  }
  /** Two more beside the one that lies there. */
  three(): void {
    this.arrows = this.arrows.filter((a) => a.gone >= 0).concat(laid(0, 0, this.ready ? 0 : 1), laid(15, 0.05, 1), laid(-15, -0.05, 1.25));
  }
  pluck(much: number): void {
    this.hum = Math.max(this.hum, much);
  }

  private release(): void {
    const power = clamp(this.pull, 0, 1.12);
    [this.to, this.letGo] = [0, false];
    if (power < 0.24 || !this.ready) {
      this.hum = Math.max(this.hum, power * 0.7);
      return;
    }
    let many = 0;
    for (const a of this.arrows) if (a.gone < 0 && a.away < 0.35) {
      [a.gone, a.away, a.power] = [0, 0, power];
      many++;
    }
    this.hum = Math.max(0.55, power);
    this.wait = 0.95;
    this.on.shot(power, many);
  }

  step(dt: number): boolean {
    this.clock += dt;
    const back = this.to === 0 ? 60 : this.slow;
    this.pull += (this.to - this.pull) * (1 - Math.exp(-dt * back));
    if (this.letGo && this.pull > this.to * 0.93) this.release();
    if (this.to === 0 && this.pull < 0.002) this.pull = 0;
    this.phase += dt * 88;
    this.hum *= Math.exp(-dt * 3.4);
    if (this.hum < 0.004) this.hum = 0;
    for (const a of this.arrows) {
      if (a.gone >= 0) {
        a.gone += dt;
        if (!a.hit && a.gone > FLIGHT + Math.abs(a.turn)) {
          a.hit = true;
          this.on.hit(a);
        }
      } else if (a.away > 0) {
        a.away = Math.max(0, a.away - dt * 1.9);
        if (a.away === 0) {
          this.pluck(0.16);
          this.on.laid();
        }
      }
    }
    this.arrows = this.arrows.filter((a) => a.gone < 0.9);
    if (this.wait >= 0) {
      this.wait -= dt;
      if (this.wait < 0 && !this.arrows.some((a) => a.gone < 0)) this.arrows.push(laid(0, 0, 1));
    }
    return this.to > 0 || this.pull > 0 || this.hum > 0 || this.wait >= 0 || this.arrows.some((a) => a.gone >= 0 || a.away > 0);
  }

  /** Mm an arrow stands along its way, 0 = on the resting string; and beside it while it comes. */
  placeOf(a: Arrow): readonly [along: number, up: number] {
    if (a.gone >= 0) return [a.gone * 9000 * (0.6 + 0.4 * a.power), a.up];
    const t = clamp(a.away, 0, 1);
    const e = t * t * (3 - 2 * t);
    const shake = this.to > 0.6 ? 0.5 * Math.sin(this.clock * 61) * this.pull : 0;
    return [-this.pull * DRAW - 130 * e, a.up - 58 * e * (0.4 + 0.6 * t) + shake * 0.4];
  }
}
