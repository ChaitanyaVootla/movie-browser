/** Arrow: bow, shaft, nock and vanes as meshes, mm: along the arrow, up the bow, to the bow's left. Pure. */
import type { V3 } from "./bow";

/** What the shader makes of it. */
export const KIND = { bow: 0, shaft: 1, nock: 2, rest: 3 } as const;
/** place, normal, u, v, kind. */
export const VERTEX = 9;
/** The bow's back from the string. */
export const BRACE = 205;

export interface Mesh {
  points: Float32Array<ArrayBuffer>;
  order: Uint16Array<ArrayBuffer>;
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const soft = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));

class Maker {
  readonly points: number[] = [];
  readonly order: number[] = [];

  /** A surface over two lists of numbers; normals from the surface itself. */
  sheet(us: readonly number[], vs: readonly number[], at: (u: number, v: number) => V3, kind: number, leave?: (u: number, v: number) => boolean, uv: (u: number, v: number) => readonly [number, number] = (u, v) => [u, v]): void {
    const from = this.points.length / VERTEX;
    const e = 1e-3;
    us.forEach((u, i) => vs.forEach((v, j) => {
      const p = at(u, v);
      const [a, b, c, d] = [at(u + e, v), at(u - e, v), at(u, v + e), at(u, v - e)];
      const x = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
      const y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      const n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
      const l = Math.hypot(...n) || 1;
      this.points.push(...p, n[0] / l, n[1] / l, n[2] / l, ...uv(u, v), kind);
      if (i === us.length - 1 || j === vs.length - 1 || leave?.((u + us[i + 1]) / 2, (v + vs[j + 1]) / 2)) return;
      const q = from + i * vs.length + j;
      this.order.push(q, q + 1, q + vs.length, q + 1, q + vs.length + 1, q + vs.length);
    }));
  }
  done(): Mesh {
    return { points: new Float32Array(this.points), order: new Uint16Array(this.order) };
  }
}

const power = (x: number, e: number) => Math.sign(x) * Math.abs(x) ** e;

/** Handle with a cut window for the arrow, leather grip under it, limbs that bend back to the string. */
export function bowMesh(): Mesh {
  const m = new Maker();
  const around = steps(0, Math.PI * 2, 56);
  const ups = [...steps(-330, -125, 22), ...steps(-122, -14, 46), ...steps(-12, -2, 12), ...steps(1, 24, 14), ...steps(28, 120, 34), ...steps(126, 330, 22)];
  m.sheet(ups, around, (a, t) => {
    const cut = soft(-9, -5, a) * (1 - soft(44, 74, a));
    const limb = Math.max(soft(62, 104, a), soft(-104, -138, a));
    const swell = Math.exp(-(((a + 58) / 26) ** 2));
    // Left and right edge, then its depth.
    const left = mix(mix(15.5 - 1.5 * swell, -6, cut), 22, limb);
    const right = mix(mix(-16.5, -25, cut), -22, limb);
    const deep = mix(mix(21 + 5 * swell, 23, cut), 5.5, limb);
    const back = BRACE + 6 * swell - 7 * cut + mix(0, 14, limb) - 0.0011 * Math.max(0, Math.abs(a) - 90) ** 2;
    return [back + deep * power(Math.sin(t), 0.62), a, (left + right) / 2 + ((left - right) / 2) * power(Math.cos(t), 0.62)];
  }, KIND.bow);
  // The pin the arrow lies on.
  m.sheet(steps(-8, 9, 4), steps(0, Math.PI * 2, 14), (s, t) => [BRACE - 6 + 1.9 * Math.cos(t), -5.4 + 1.9 * Math.sin(t), s], KIND.rest);
  return m.done();
}

const R = 3.7;

export function arrowMesh(): Mesh {
  const m = new Maker();
  const around = steps(0, Math.PI * 2, 32);
  m.sheet([11, 11.6, 12.5, 20, 40, 90, 140, 200, 300, 400, 500, 600, 690, 694, 700, 712, 736], around, (d, t) => {
    const r = d < 12.5 ? mix(R * 0.86, R, (d - 11) / 1.5) : d < 690 ? R : d < 700 ? mix(R, 4.6, (d - 690) / 10) : mix(4.6, 0.1, (d - 700) / 36);
    return [d, r * Math.sin(t), r * Math.cos(t)];
  }, KIND.shaft);
  // The head: four thin blades.
  for (let k = 0; k < 4; k++) m.sheet(steps(0, 1, 8), steps(0, 1, 3), (t, h) => {
    const r = 3 + 12 * h * Math.max(0, 1 - t) ** 0.8 + 0.01;
    const w = (k * Math.PI) / 2 + 0.5 + 0.02 * t;
    return [694 + 74 * t - 3 * h * (1 - t), r * Math.sin(w), r * Math.cos(w)];
  }, KIND.shaft);
  // The nock: two cheeks with the slot for the string between them.
  const slot = 1.55;
  m.sheet([-7.5, -7.3, -6.8, -5.6, -4, -2, 0, 1.6, 2.6, 2.61, 5, 8, 11, 12], steps(0, Math.PI * 2, 48), (d, t) => {
    const r = mix(4.5, 3.9, soft(-3, 10, d)) * (d < -5.6 ? Math.sqrt(Math.max(0, 1 - ((-5.6 - d) / 1.9) ** 2 * 0.98)) : 1);
    let s = r * Math.cos(t);
    if (d < 2.605) s = Math.sign(s || 1) * Math.max(slot + (d < -4 ? 0.5 * soft(-4, -7.5, d) : 0), Math.abs(s));
    return [d, r * Math.sin(t) * (d < 2.6 ? 0.94 : 1), s];
  }, KIND.nock, (d, t) => d < 2.605 && Math.abs(Math.cos(t)) < 0.066);
  return m.done();
}

/** From where to where on the shaft the vanes stand. */
export const VANES = [27, 131] as const;

export function vaneMesh(turn: number): Mesh {
  const m = new Maker();
  const [a, b] = VANES;
  const high = (t: number) => 19 * Math.min(1, Math.max(0, 1 - t) * 1.25) ** 0.72 * soft(-0.05, 0.1, t) ** 0.7;
  m.sheet(steps(0, 1, 40), steps(0, 1, 10), (t, h) => {
    const d = mix(a, b, t);
    const w = turn + 0.1 * t + 0.16 * h * h + 0.03 * Math.sin(t * 19 + turn * 3) * h;
    const r = R * 0.9 + high(t) * h;
    return [d - 9 * h * (1 - 0.5 * t), r * Math.sin(w), r * Math.cos(w)];
  }, turn, undefined, (t, h) => [t, h]);
  return m.done();
}

/** A tube along -1..1, turned 0..1: the string. */
export function tubeMesh(): Mesh {
  const m = new Maker();
  m.sheet(steps(-1, 1, 120), steps(0, 1, 22), (u, v) => [u, v, 0], 0);
  return m.done();
}
