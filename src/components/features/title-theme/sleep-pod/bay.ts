/** Where the pods stand and how they sleep and wake (pure). World: X to the right of the walkway's middle, Y up, Z away from us; metres. */
import { clamp } from "../kit/geometry";

/** The still's own room: its vanishing point (css px), how many px a metre has at one metre, and the eye's height. */
export interface View {
  x: number;
  y: number;
  f: number;
  eye: number;
}
export const EYE = 0.34;
/** The vanishing point on the still, and the size of a metre, in shares of its width and height. */
export const viewOf = (still: { left: number; top: number; width: number; height: number }): View => ({
  x: still.left + 0.497 * still.width, y: still.top + 0.644 * still.height, f: still.width * 0.9375, eye: EYE,
});
export const project = (v: View, x: number, y: number, z: number): readonly [number, number] => [v.x + (v.f * x) / z, v.y - (v.f * (y - v.eye)) / z];

export interface Pod {
  x: number;
  z: number;
  /** Turned to the walkway and to us, radians; the hand it stands on. */
  yaw: number;
  side: -1 | 1;
  rank: number;
  /** 0 asleep .. 1 awake; what it goes to; how warm its light is; how far the rings have climbed; the lid, radians. */
  glow: number;
  goal: number;
  warm: number;
  climb: number;
  lid: number;
  seed: number;
}

/** Metres between two pods of a rank, and the ranks' distances from the middle of the walkway. */
const GAP = 1.34;
const RANKS = [1.66, 3.55, 5.5, 7.5, 9.6] as const;

export interface Rows {
  side: -1 | 1;
  /** Where the first pod of the front rank stands. */
  first: number;
  /** How far out the front rank stands, over the usual. */
  out?: number;
  ranks: number;
}

/** All pods, the farthest first. */
export function bayOf(rows: readonly Rows[], rng: () => number): Pod[] {
  const pods: Pod[] = [];
  for (const r of rows) {
    for (let rank = 0; rank < r.ranks; rank++) {
      const x = RANKS[rank] + (r.out ?? 0);
      for (let i = 0, z = r.first + rank * 0.62; z < 13 + rank * 1.6; i++, z += GAP * (1 + 0.04 * i)) {
        pods.push({ x: x * r.side, z, yaw: r.side * 0.06, side: r.side, rank, glow: 0, goal: 0, warm: 0, climb: -1, lid: 0, seed: rng() });
      }
    }
  }
  return pods.sort((a, b) => b.z - a.z);
}

/** How tall the pods are built, of the mesh. */
export const TALL = 0.93;

/** A place of a pod's own (metres, lid shut) in the world. As the vertex shader does it. */
export function placeOf(pod: Pod, own: readonly [number, number, number]): readonly [x: number, y: number, z: number] {
  const [c, s] = [0.995, 0.09983];
  const [px, py, pz] = [own[0] * pod.side, own[1] * c + own[2] * s, own[2] * c - own[1] * s];
  const [t, u] = [Math.cos(pod.yaw), Math.sin(pod.yaw)];
  return [pod.x + TALL * (px * t + pz * u), TALL * py, pod.z - TALL * (pz * t - px * u)];
}

/** Seconds until the light that starts at `from` reaches a pod. */
export const waveAt = (from: Pod, to: Pod) => Math.hypot((to.x - from.x) * 0.8, to.z - from.z) * 0.17;

/** A lid over its time 0..1: a click of the lock, wide open, held, closed softly. `open`: share at which it stands open, `shut`: at which it begins to close. */
export function lidAt(k: number, open: number, shut: number): number {
  const soft = (x: number) => x * x * (3 - 2 * x);
  if (k <= 0 || k >= 1) return 0;
  if (k < open) {
    const x = k / open;
    return x < 0.18 ? 0.05 * soft(x / 0.18) : 0.05 + 0.95 * soft((x - 0.18) / 0.82) ** 0.8;
  }
  return k < shut ? 1 : 1 - soft((k - shut) / (1 - shut));
}

/** The hand wipes the inside of the near pod's glass: a small picture, 0 frosted .. 1 clear, that freezes over again. */
export class Wiped {
  readonly wide = 32;
  readonly high = 64;
  readonly cells = new Float32Array(this.wide * this.high);
  readonly bytes = new Uint8Array(this.wide * this.high);
  private clear = false;

  /** `u`, `v`: 0..1 on the glass, `r` in widths of the glass. */
  wipe(u: number, v: number, r: number, much: number): void {
    const [cx, cy, rr] = [u * this.wide, v * this.high, r * this.wide];
    for (let y = Math.max(0, Math.floor(cy - rr)); y <= Math.min(this.high - 1, cy + rr); y++) {
      for (let x = Math.max(0, Math.floor(cx - rr)); x <= Math.min(this.wide - 1, cx + rr); x++) {
        const far = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rr;
        const i = y * this.wide + x;
        this.cells[i] = clamp(Math.max(this.cells[i], much * (1 - far * far) * 1.5), 0, 1);
      }
    }
    this.clear = true;
  }
  /** It freezes over from the edges of what is clear. True while something is clear. */
  step(dt: number): boolean {
    if (!this.clear) return false;
    let most = 0;
    for (let i = 0; i < this.cells.length; i++) {
      if (this.cells[i] <= 0) continue;
      this.cells[i] = Math.max(0, this.cells[i] - dt * 0.13);
      most = Math.max(most, this.cells[i]);
      this.bytes[i] = Math.round(this.cells[i] * 255);
    }
    this.clear = most > 0;
    if (!this.clear) this.bytes.fill(0);
    return this.clear;
  }
}

/** Cold breath: soft balls of mist in the world, that fall out of a pod, reach the floor and run along it. */
export interface Breath {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  grows: number;
  age: number;
  life: number;
  much: number;
  seed: number;
}
export const MOST_BREATH = 90;

export class Mist {
  list: Breath[] = [];
  constructor(private readonly rng: () => number) {}
  /** `front`: where the pod looks, in x and towards us. */
  pour(n: number, at: readonly [number, number, number], front: readonly [number, number], hard: number): void {
    const { rng } = this;
    for (let i = 0; i < n; i++) {
      const speed = hard * (0.35 + 0.75 * rng());
      const side = (rng() - 0.5) * 0.7;
      this.list.push({
        x: at[0] + (rng() - 0.5) * 0.5 * front[1], y: at[1] * (0.1 + 0.75 * rng()), z: at[2] - 0.12 - rng() * 0.2,
        vx: front[0] * speed + side * front[1] * 0.4, vy: 0.05 - rng() * 0.25, vz: -front[1] * speed, size: 0.16 + 0.14 * rng(), grows: 0.26 + 0.2 * rng(), age: -rng() * 0.5, life: 2.4 + 2 * rng(), much: 0.16 + 0.22 * rng(), seed: rng(),
      });
    }
    if (this.list.length > MOST_BREATH) this.list.splice(0, this.list.length - MOST_BREATH);
  }
  step(dt: number): boolean {
    for (const b of this.list) {
      b.age += dt;
      if (b.age < 0) continue;
      const low = b.size * 0.42;
      b.vy += (b.y > low ? -0.62 : 0) * dt;
      if (b.y <= low && b.vy < 0) {
        // What falls runs on along the floor.
        const l = Math.hypot(b.vx, b.vz) || 1;
        b.vx += (b.vx / l) * -b.vy * 0.55;
        b.vz += (b.vz / l) * -b.vy * 0.55;
        b.vy = 0;
      }
      const slow = Math.exp(-dt * 0.75);
      b.vx *= slow;
      b.vz *= slow;
      b.x += b.vx * dt;
      b.y = Math.max(low, b.y + b.vy * dt);
      b.z = Math.max(1.6, b.z + b.vz * dt);
      b.size += b.grows * dt;
    }
    this.list = this.list.filter((b) => b.age < b.life);
    return this.list.length > 0;
  }
}
