/** The rig of the wing (pure): an arm of three bones, rows of feathers on it, every feather on its own springs. Css px, y down, z towards us. */
import type { Rng } from "../kit";

export type V3 = readonly [number, number, number];

export interface Pose {
  /** Shoulder, elbow, wrist, last joint of the hand. */
  arm: readonly [V3, V3, V3, V3];
  /** Where the feathers point (degrees; 180 left, 90 down): the first of the hand, those at the wrist, those at the elbow. */
  fan: readonly [number, number, number];
  /** How far their tips come towards us, as a slope: hand, arm. */
  near: readonly [number, number];
  reach: number;
  /** Turned like the slats of a blind. */
  roll: number;
}

export type PoseName = "rest" | "shield" | "full" | "drawn";

/** One feather, 16 numbers for the shader: base and length, direction and width, face and kind, seed, colour, bend, glint. */
export const FEATHER = 16;
/** Long blades, large, small and smallest covers. */
export const Row = { long: 0, large: 1, small: 2, plate: 3 } as const;
type RowKind = (typeof Row)[keyof typeof Row];

interface Feather {
  row: RowKind;
  /** 0 at the end of the hand, 1 at the wrist, 2 at the elbow, 3 at the shoulder. */
  along: number;
  length: number;
  width: number;
  lift: number;
  /** Red paint, 0..1. */
  tint: number;
  seed: number;
  turn: number;
  turnV: number;
  up: number;
  upV: number;
  twist: number;
  twistV: number;
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mix3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const RAD = Math.PI / 180;

export function mixPose(a: Pose, b: Pose, k: number): Pose {
  return {
    arm: [mix3(a.arm[0], b.arm[0], k), mix3(a.arm[1], b.arm[1], k), mix3(a.arm[2], b.arm[2], k), mix3(a.arm[3], b.arm[3], k)],
    fan: [mix(a.fan[0], b.fan[0], k), mix(a.fan[1], b.fan[1], k), mix(a.fan[2], b.fan[2], k)],
    near: [mix(a.near[0], b.near[0], k), mix(a.near[1], b.near[1], k)],
    reach: mix(a.reach, b.reach, k),
    roll: mix(a.roll, b.roll, k),
  };
}

const HAND = [690, 742, 760, 748, 716, 672, 622, 572, 526, 484];
/** Length of the long blade at a place of the arm. */
function lengthAt(along: number): number {
  if (along <= 1) {
    const t = along * (HAND.length - 1);
    const i = Math.min(HAND.length - 2, Math.floor(t));
    return mix(HAND[i], HAND[i + 1], t - i);
  }
  return along < 2 ? mix(462, 292, along - 1) : mix(292, 180, along - 2);
}

export class Wing {
  readonly feathers: Feather[] = [];
  readonly data: Float32Array<ArrayBuffer>;
  pose: Pose;
  /** 0..1: all of them tremble. */
  sing = 0;
  private clock = 0;

  constructor(readonly poses: Readonly<Record<PoseName, Pose>>, readonly size: number, rng: Rng, light = false) {
    const row = (kind: RowKind, n: number, to: number, share: number, width: number, lift: number, tint: (a: number) => number) => {
      for (let i = 0; i < n; i++) {
        const along = kind === Row.long && i < HAND.length ? i / (HAND.length - 1) : (kind === Row.long ? 1 + ((i - HAND.length + 1) / (n - HAND.length)) * (to - 1) : (i / (n - 1)) * to);
        this.feathers.push({
          row: kind, along, length: lengthAt(along) * share * (1 + 0.05 * (rng() - 0.5)), width: width * (along > 1 ? 0.92 : 1) * (1 + 0.06 * (rng() - 0.5)), lift: lift - along * 0.6, tint: tint(along) * (0.75 + 0.25 * rng()), seed: rng(),
          turn: 0, turnV: 0, up: 0, upV: 0, twist: 0, twistV: 0,
        });
      }
    };
    const k = light ? 0.8 : 1;
    row(Row.long, Math.round(24 * k), 2.75, 1, 70, 0, () => 0);
    row(Row.large, Math.round(19 * k), 2.6, 0.45, 70, 10, (a) => (a > 0.1 && a < 2.3 ? 1 : 0));
    row(Row.small, Math.round(17 * k), 2.5, 0.25, 62, 19, () => 0);
    row(Row.plate, Math.round(13 * k), 2.4, 0.125, 62, 28, () => 0);
    this.data = new Float32Array(this.feathers.length * FEATHER);
    this.pose = poses.rest;
    for (const f of this.feathers) f.turn = this.aim(f);
    this.write();
  }

  private aim(f: Feather): number {
    const [a, b, c] = this.pose.fan;
    const t = f.along;
    // The small ones lie more along the arm.
    const lean = f.row === Row.long ? 0 : f.row === Row.large ? 3 : f.row === Row.small ? 7 : 13;
    return (t <= 1 ? mix(a, b, t) : t <= 2 ? mix(b, c, t - 1) : c - 6 * (t - 2)) + lean * Math.min(1, t * 1.4);
  }

  base(along: number): V3 {
    const { arm } = this.pose;
    if (along <= 1) return mix3(arm[3], arm[2], along);
    return along <= 2 ? mix3(arm[2], arm[1], along - 1) : mix3(arm[1], arm[0], along - 2);
  }

  /** Lifts one feather, its neighbours a little. */
  push(index: number, up: number, twist: number): void {
    for (let d = -2; d <= 2; d++) {
      const f = this.feathers[index + d];
      if (!f || f.row !== this.feathers[index].row) continue;
      const k = d === 0 ? 1 : Math.abs(d) === 1 ? 0.45 : 0.15;
      f.upV += up * k;
      f.twistV += twist * k;
    }
  }

  /** Every feather gets a knock, one after the other from the shoulder outwards when `wave` runs 0..1. */
  ruffle(from: number, to: number, up: number, twist: number): void {
    for (const f of this.feathers) {
      const at = 1 - f.along / 3;
      if (at > from && at <= to) {
        f.upV += up * (0.6 + 0.8 * f.seed);
        f.twistV += twist * (f.seed - 0.3);
      }
    }
  }

  step(dt: number): boolean {
    this.clock += dt;
    let moving = this.sing > 0.001;
    const n = Math.max(1, Math.ceil(dt / 0.009));
    const h = dt / n;
    for (const f of this.feathers) {
      const aim = this.aim(f);
      // The long ones are heavy and slow, the small ones quick.
      const quick = f.row === Row.long ? 1 : 1.3;
      const stiff = 520 * quick;
      for (let i = 0; i < n; i++) {
        f.turnV += ((aim - f.turn) * stiff - f.turnV * 27 * quick) * h;
        f.turn += f.turnV * h;
        f.upV += (-f.up * 190 * quick - f.upV * 6.5) * h;
        f.up = Math.max(-0.32, Math.min(0.26, f.up + f.upV * h));
        f.twistV += (-f.twist * 240 * quick - f.twistV * 7) * h;
        f.twist = Math.max(-0.55, Math.min(0.55, f.twist + f.twistV * h));
      }
      if (Math.abs(aim - f.turn) > 0.02 || Math.abs(f.turnV) > 0.3 || Math.abs(f.up) > 0.0012 || Math.abs(f.upV) > 0.02 || Math.abs(f.twist) > 0.002 || Math.abs(f.twistV) > 0.03) moving = true;
    }
    this.write();
    return moving;
  }

  private write(): void {
    const { pose, data, size } = this;
    for (const [i, f] of this.feathers.entries()) {
      const hum = this.sing * Math.sin(this.clock * (54 + 26 * f.seed) + f.seed * 40);
      const a = (f.turn + hum * 0.5) * RAD;
      const near = mix(pose.near[0], pose.near[1], Math.min(1, f.along)) + f.up + hum * 0.012;
      const d = unit([Math.cos(a), Math.sin(a), near]);
      let n = unit([-d[0] * d[2], -d[1] * d[2], 1 - d[2] * d[2]]);
      const r = pose.roll + f.twist + hum * 0.05;
      const c = cross(n, d);
      n = unit([n[0] * Math.cos(r) + c[0] * Math.sin(r), n[1] * Math.cos(r) + c[1] * Math.sin(r), n[2] * Math.cos(r) + c[2] * Math.sin(r)]);
      const b = this.base(f.along);
      const lift = f.lift * size;
      data.set([b[0], b[1], b[2] + lift, f.length * size * (f.row === Row.long ? pose.reach : mix(1, pose.reach, 0.4)), d[0], d[1], d[2], f.width * size, n[0], n[1], n[2], f.row, f.seed, f.tint, 0.05 + f.up * 0.5, Math.min(1, Math.abs(f.twistV) * 0.12 + this.sing * 0.6)], i * FEATHER);
    }
  }

  /** The long or large feather under a point (as seen), or -1; `see` = from the wing's space to the page. */
  under(x: number, y: number, see: (p: V3) => readonly [number, number]): number {
    let best = -1;
    let least = 1;
    const { data } = this;
    for (let i = 0; i < this.feathers.length; i++) {
      const f = this.feathers[i];
      if (f.row > Row.large) continue;
      const o = i * FEATHER;
      const a = see([data[o], data[o + 1], data[o + 2]]);
      const l = data[o + 3];
      const b = see([data[o] + data[o + 4] * l, data[o + 1] + data[o + 5] * l, data[o + 2] + data[o + 6] * l]);
      const [vx, vy] = [b[0] - a[0], b[1] - a[1]];
      const t = ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy || 1);
      if (t < 0.05 || t > 1.02) continue;
      const off = Math.hypot(x - a[0] - vx * t, y - a[1] - vy * t) / (data[o + 7] * 0.62) - (f.row === Row.large ? 0.25 : 0);
      if (off < least) [least, best] = [off, i];
    }
    return best;
  }
}
