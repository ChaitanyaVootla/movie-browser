/** An open umbrella as numbers (pure): eight ribs that bend, a cloth between them, held at its grip. The shaders bend the same ribs (shaders.ts BONES). */
import { clamp } from "../kit/geometry";

export const PANELS = 8;
/** From the grip to the top, in rib lengths. */
export const STAFF = 1.02;
export type Three = readonly [x: number, y: number, z: number];

/** What the ribs do: 0 folded, 1 open, 2 blown inside out. */
export function ribAt(s: number, open: number): readonly [out: number, down: number] {
  const [folded, turned] = [clamp(open, 0, 1), clamp(open - 1, 0, 1.2)];
  const a = 0.11 + (1.536 - 0.11) * folded + 0.124 * turned;
  let b = -0.03 - 0.703 * folded + 1.518 * turned;
  if (Math.abs(b) < 0.01) b = 0.01;
  return [(Math.cos(a) - Math.cos(a + b * s)) / b, (Math.sin(a + b * s) - Math.sin(a)) / b];
}

export interface Pose {
  /** The grip on the hero, css px, z towards us. */
  grip: Three;
  /** Leaning to the right, and its top away from us. */
  roll: number;
  pitch: number;
  spin: number;
  open: number;
}

/** From the umbrella (rib lengths, y up from the top of the staff) to the hero. */
export function toHero(p: Three, pose: Pose, long: number): Three {
  const [x, y, z] = [p[0] * long, (p[1] + STAFF) * long, p[2] * long];
  const [cp, sp, cr, sr] = [Math.cos(pose.pitch), Math.sin(pose.pitch), Math.cos(pose.roll), Math.sin(pose.roll)];
  const up = y * cp + z * sp;
  return [pose.grip[0] + x * cr + up * sr, pose.grip[1] - (up * cr - x * sr), pose.grip[2] + z * cp - y * sp];
}

/** The end of rib k (whole numbers) or a place on the hem between two. */
export function hemAt(k: number, pose: Pose, long: number): Three {
  const [out, down] = ribAt(1, pose.open);
  const i = Math.floor(k);
  const f = k - i;
  const [a, b] = [pose.spin + (i * Math.PI) / 4, pose.spin + ((i + 1) * Math.PI) / 4];
  return toHero([(Math.cos(a) * (1 - f) + Math.cos(b) * f) * out, -down, (Math.sin(a) * (1 - f) + Math.sin(b) * f) * out], pose, long);
}

/** Where the grip is when the middle of the umbrella is there. */
export function gripFor(middle: Three, roll: number, pitch: number, long: number): Three {
  const o = toHero([0, -0.25, 0], { grip: [0, 0, 0], roll, pitch, spin: 0, open: 1 }, long);
  return [middle[0] - o[0], middle[1] - o[1], middle[2] - o[2]];
}

/** Pulls a number home. */
export class Spring {
  speed = 0;
  constructor(public at: number, private readonly fast: number, private readonly damp: number) {}
  step(aim: number, dt: number): boolean {
    this.speed += ((aim - this.at) * this.fast * this.fast - 2 * this.damp * this.fast * this.speed) * dt;
    this.at += this.speed * dt;
    if (Math.abs(aim - this.at) + Math.abs(this.speed) * 0.1 > 0.0006) return true;
    this.at = aim;
    this.speed = 0;
    return false;
  }
}

/** Numbers of one drop: x, y, z, size, speed right and down, how much of it is left to live (seconds). */
export const NUMBERS = 7;
export const MOST = 460;
const DOWN = 1500;

/** The drops that fly alone: off the hem, off the cloth, up from the ground. */
export class Water {
  readonly drops = new Float32Array(MOST * NUMBERS);
  count = 0;

  constructor(private readonly rng: () => number, private readonly ground: number) {}

  add(at: Three, size: number, right: number, down: number, life: number): void {
    if (this.count >= MOST) return;
    this.drops.set([at[0], at[1], at[2], size, right, down, life], this.count++ * NUMBERS);
  }

  step(dt: number): void {
    const { drops: d, rng } = this;
    let up: Three[] = [];
    for (let i = 0; i < this.count; i++) {
      const n = i * NUMBERS;
      d[n + 5] += DOWN * dt;
      d[n] += d[n + 4] * dt;
      d[n + 1] += d[n + 5] * dt;
      d[n + 6] -= dt;
      const floor = this.ground + d[n + 2] * 0.16;
      const wet = d[n + 1] >= floor && d[n + 5] > 0;
      if (!wet && d[n + 6] > 0) continue;
      if (wet && d[n + 3] > 1.05) up.push([d[n], floor - 1, d[n + 2]]);
      this.count--;
      d.copyWithin(n, this.count * NUMBERS, (this.count + 1) * NUMBERS);
      i--;
    }
    up = up.slice(0, 24);
    for (const at of up) for (let k = 0; k < 3; k++) this.add(at, 0.6 + 0.35 * rng(), (rng() - 0.5) * 130, -70 - 130 * rng(), 0.5);
  }
}
