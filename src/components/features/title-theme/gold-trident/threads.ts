/** Threads of spun water (pure): the wake each point leaves behind it, and the water that winds itself round the head. */
import type { Spot } from "./shape";

/** Numbers a corner has: x, y, z, side | how much, way along in px, warm, seed. */
export const THREAD = 8;
/** Points a wake remembers. */
export const WAKE = 34;
export const WINDS = 8;
export const WIND_POINTS = 46;

export interface Joint {
  x: number;
  y: number;
  z: number;
  /** Half its width, css px. */
  wide: number;
  much: number;
}

/** Writes a ribbon through `joints` as a triangle strip; returns the corners written. */
export function ribbon(out: Float32Array, at: number, joints: readonly Joint[], warm: number, seed: number): number {
  let way = 0;
  joints.forEach((j, i) => {
    const [a, b] = [joints[Math.max(0, i - 1)], joints[Math.min(joints.length - 1, i + 1)]];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const l = Math.hypot(dx, dy) || 1;
    if (i) way += Math.hypot(j.x - a.x, j.y - a.y);
    for (const side of [-1, 1]) out.set([j.x - (dy / l) * j.wide * side, j.y + (dx / l) * j.wide * side, j.z, side, j.much, way, warm, seed], (at + i * 2 + (side + 1) / 2) * THREAD);
  });
  return joints.length * 2;
}

/** The same way with `n` pieces between two joints, round instead of cornered. */
export function rounded(joints: readonly Joint[], n: number): Joint[] {
  const out: Joint[] = [];
  for (let i = 0; i + 1 < joints.length; i++) {
    const [a, b, c, d] = [joints[Math.max(0, i - 1)], joints[i], joints[i + 1], joints[Math.min(joints.length - 1, i + 2)]];
    for (let j = 0; j < n; j++) {
      const k = j / n;
      const at = (key: keyof Joint) => {
        const [p, q, r, s] = [a[key], b[key], c[key], d[key]];
        return q + 0.5 * k * (r - p + k * (2 * p - 5 * q + 4 * r - s + k * (3 * (q - r) + s - p)));
      };
      out.push({ x: at("x"), y: at("y"), z: at("z"), wide: Math.max(0, at("wide")), much: Math.max(0, at("much")) });
    }
  }
  if (joints.length) out.push(joints[joints.length - 1]);
  return out;
}

export class Wake {
  joints: (Joint & { age: number })[] = [];

  /** The point is at `p` now and came with `speed` px/s. True while a trace of it is there. */
  step(dt: number, p: Spot, speed: number, size: number): boolean {
    for (const j of this.joints) {
      j.age += dt;
      // It widens, thins and drifts up a little.
      j.wide += dt * 7 * size;
      j.y -= dt * 7 * size;
      j.much *= Math.exp(-dt * 1.5);
    }
    const last = this.joints[0];
    const much = Math.min(1, Math.max(0, speed - 26) / 210);
    if (!last || Math.hypot(p[0] - last.x, p[1] - last.y) > 9 * size) this.joints.unshift({ x: p[0], y: p[1], z: p[2], wide: 5 * size, much, age: 0 });
    else [last.x, last.y, last.z] = p;
    this.joints = this.joints.filter((j, i) => i < WAKE && j.age < 2.6);
    return this.joints.some((j) => j.much > 0.012);
  }
}

/** Where thread `i` of the wound water runs, in the trident's own space, k 0..1 from low to high. `wide` 0 round the head .. 1 a tall column. */
export function windAt(i: number, k: number, turn: number, wide: number): Spot {
  const own = i / WINDS;
  const low = -0.42 - 0.9 * wide + 0.12 * Math.sin(i * 2.4);
  const high = 1.12 + 0.25 * wide + 0.1 * Math.sin(i * 1.7);
  const y = low + (high - low) * k;
  const far = (0.40 + 0.06 * Math.sin(i * 3.1) + 0.42 * wide) * (0.42 + 0.72 * Math.sin(Math.PI * Math.min(1, 0.12 + 0.86 * k)));
  const a = own * Math.PI * 2 + turn * (0.85 + 0.3 * Math.sin(i * 5)) + k * (3.4 + 1.2 * Math.sin(i));
  return [Math.cos(a) * far, y, Math.sin(a) * far];
}
