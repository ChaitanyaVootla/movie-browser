/** How the box moves: the slow turn, the plates that follow a pointer, the unlocking. Pure. */
import { clamp } from "../kit";
import { DISCS, type Part } from "./parts";

const ease = (t: number) => t * t * (3 - 2 * t);
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);

/** Column-major: yaw about the upright axis, then tipped towards the viewer. */
export function turnOf(yaw: number, pitch: number, out = new Float32Array(9)): Float32Array {
  const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  out.set([cy, sy * sp, -sy * cp, 0, cp, sp, sy, -cy * sp, cy * cp]);
  return out;
}
/** A face's right, up and out in the cube. */
export const AXES: readonly (readonly (readonly [number, number, number])[])[] = [
  [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
  [[-1, 0, 0], [0, 1, 0], [0, 0, -1]],
  [[0, 0, 1], [0, 1, 0], [-1, 0, 0]],
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
  [[1, 0, 0], [0, 0, 1], [0, -1, 0]],
];
const rotate = (m: Float32Array, v: readonly number[]): [number, number, number] => [
  m[0] * v[0] + m[3] * v[1] + m[6] * v[2],
  m[1] * v[0] + m[4] * v[1] + m[7] * v[2],
  m[2] * v[0] + m[5] * v[1] + m[8] * v[2],
];

/** Seconds into the unlocking: when the layer has turned, when it slams shut, when all is quiet. */
export const TURNED = 1.35;
export const SHUT = 1.95;
export const OVER = 3.7;
export interface Unlock {
  /** Plates out, 0..1. */
  open: number;
  /** The layer's turn, 0..1, and its rise. */
  turn: number;
  rise: number;
  leak: number;
  /** The cracks in the sky: how far they have run, and how bright. */
  run: number;
  sky: number;
}
export function unlock(t: number): Unlock {
  const shut = span(t, SHUT - 0.16, SHUT) ** 2;
  const turn = span(t, 0.38, TURNED);
  // It sticks a moment half way, like a lock with one more tooth.
  const caught = turn < 0.42 ? ease(turn / 0.42) * 0.38 : 0.38 + 0.62 * ease((turn - 0.42) / 0.58);
  return {
    open: ease(span(t, 0, 0.4)) * (1 - shut),
    turn: caught,
    rise: 0.09 * ease(span(t, 0.2, 0.5)) * (1 - shut),
    leak: t < SHUT ? 1 + 2.3 * ease(span(t, 0.05, 0.7)) * (1 - 0.75 * shut) : 0.12 + 0.88 * ease(span(t, SHUT + 0.35, OVER)),
    run: 1 - (1 - span(t, 0.42, 1.25)) ** 2,
    sky: span(t, 0.4, 0.55) * (1 - ease(span(t, SHUT - 0.1, SHUT + 0.45))),
  };
}
/** The shudder after it slams, px-ish units of the box. */
export const jolt = (t: number): number => (t < SHUT ? 0 : Math.exp(-(t - SHUT) * 7) * Math.sin((t - SHUT) * 52) * 0.05);

export interface Plates {
  parts: readonly Part[];
  /** Slide u, slide v, lift: where each is, and how fast. */
  at: Float32Array;
  speed: Float32Array;
}
export function createPlates(parts: readonly Part[]): Plates {
  const n = (parts.length + DISCS.length) * 3;
  return { parts: [...parts, ...DISCS], at: new Float32Array(n), speed: new Float32Array(n) };
}
export interface Reach {
  /** The pointer, from the box's centre, in units, y up. */
  x: number;
  y: number;
}
const RANGE = 2.1;
/** One step of all plates; `one` = a plate that re-seats on its own. Returns the fastest speed. */
export function stepPlates(p: Plates, rot: Float32Array, dt: number, reach: Reach | null, open: number, one: { i: number; k: number } | null): number {
  let fastest = 0;
  p.parts.forEach((part, i) => {
    if (part.kind !== "plate") return;
    const isDisc = i >= p.parts.length - DISCS.length;
    const [U, V, H] = AXES[part.face];
    const want = [0, 0, open * (isDisc ? 0.1 : 0.07 + 0.09 * part.dice)];
    if (reach) {
      const out = rotate(rot, H);
      const [ru, rv] = [rotate(rot, U), rotate(rot, V)];
      const cx = ru[0] * part.c[0] + rv[0] * part.c[1] + out[0];
      const cy = ru[1] * part.c[0] + rv[1] * part.c[1] + out[1];
      const [dx, dy] = [reach.x - cx, reach.y - cy];
      const d = Math.hypot(dx, dy);
      const k = out[2] > 0.05 ? ease(clamp(1 - d / RANGE, 0, 1)) : 0;
      if (k > 0) {
        want[2] = Math.max(want[2], 0.1 * k);
        const along = part.half[0] > part.half[1] ? 0 : 1;
        const axis = along ? rv : ru;
        if (!isDisc) want[along] = 0.13 * k * clamp((dx * axis[0] + dy * axis[1]) * 2.2, -1, 1);
      }
    }
    if (one && one.i === i) {
      const s = Math.sin(one.k * Math.PI);
      want[2] = Math.max(want[2], 0.075 * s);
      want[part.half[0] > part.half[1] ? 0 : 1] += 0.09 * Math.sin(one.k * Math.PI * 2) * s;
    }
    for (let a = 0; a < 3; a++) {
      const j = i * 3 + a;
      const stiff = a === 2 ? 210 : 120;
      p.speed[j] += ((want[a] - p.at[j]) * stiff - p.speed[j] * 2 * Math.sqrt(stiff) * 0.8) * dt;
      p.at[j] += p.speed[j] * dt;
      if (a === 2 && p.at[j] < -0.01) {
        p.at[j] = -0.01;
        p.speed[j] *= -0.2;
      }
      fastest = Math.max(fastest, Math.abs(p.speed[j]), Math.abs(want[a] - p.at[j]) * 2);
    }
  });
  return fastest;
}
