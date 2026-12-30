/** Nine old knives of our own as meshes (pure). x runs from the pommel to the point, 0 is where the knife is pinned; lengths in px of a knife 200 long. */
type V3 = readonly [number, number, number];
/** x, y, z, normal, material, along, across. */
export const EACH = 9;
export const STEEL = 0;
export const BRASS = 1;
export const WOOD = 2;
export const HORN = 3;
export const WIRE = 4;
export const RED = 5;
export const IRON = 6;

export interface Mesh {
  data: Float32Array;
  list: Uint16Array;
  /** Where point and pommel are, and where the handle takes the blade in. */
  tip: number;
  end: number;
}

/** Along, the middle, half the width, half the thickness. */
type Slice = readonly [at: number, mid: number, a: number, b: number];
type Shape = "round" | "two" | "one";

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

class Maker {
  readonly out: number[] = [];
  readonly tris: number[] = [];

  /** A body from slices. `upright`: it runs across the knife, as a guard does. */
  loft(slices: readonly Slice[], shape: Shape, material: number, upright = false): void {
    const ring = this.ring(shape);
    const rows = slices.length;
    const at = (j: number, i: number): V3 => {
      const [along, mid, a, b] = slices[Math.min(rows - 1, Math.max(0, j))];
      const [y, z] = ring[((i % ring.length) + ring.length) % ring.length];
      return upright ? [mid + y * a, along, z * b] : [along, mid + y * a, z * b];
    };
    const smooth = shape === "round";
    for (let i = 0; i < ring.length; i++) {
      const o = this.out.length / EACH;
      for (let j = 0; j < rows; j++) for (const k of [0, 1]) {
        const p = at(j, i + k);
        const long = sub(at(j + 1, i + k), at(j - 1, i + k));
        const wide = smooth ? sub(at(j, i + k + 1), at(j, i + k - 1)) : sub(at(j, i + 1), at(j, i));
        let n = upright ? cross(wide, long) : cross(long, wide);
        if (Math.hypot(...n) < 1e-6) n = upright ? [0, Math.sign(j - 0.5), 0] : [Math.sign(j - 0.5), 0, 0.2];
        const l = Math.hypot(...n);
        this.out.push(...p, n[0] / l, n[1] / l, n[2] / l, material, j / (rows - 1), ring[(i + k) % ring.length][0]);
      }
      for (let j = 0; j < rows - 1; j++) this.tris.push(o + j * 2, o + j * 2 + 1, o + j * 2 + 3, o + j * 2, o + j * 2 + 3, o + j * 2 + 2);
    }
  }
  private ring(shape: Shape): [number, number][] {
    if (shape === "round") return Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * Math.PI * 2), Math.sin((i / 16) * Math.PI * 2)]);
    // Two edges with a ridge between them, or a back and one edge; both with the bright band where they were ground.
    if (shape === "two") return [[1, 0], [0.74, 0.62], [0, 1], [-0.74, 0.62], [-1, 0], [-0.74, -0.62], [0, -1], [0.74, -0.62]];
    return [[-1, 0.9], [0.52, 0.72], [1, 0], [0.52, -0.72], [-1, -0.9]];
  }
  ball(x: number, r: number, material: number, long = 1): void {
    this.loft(Array.from({ length: 9 }, (_, i): Slice => {
      const a = -Math.PI / 2 + (i / 8) * Math.PI;
      return [x + Math.sin(a) * r * long, 0, Math.cos(a) * r + 0.01, Math.cos(a) * r + 0.01];
    }), "round", material);
  }
  done(tip: number, end: number): Mesh {
    return { data: new Float32Array(this.out), list: new Uint16Array(this.tris), tip, end };
  }
}

const steps = (n: number, f: (t: number) => Slice): Slice[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const soft = (a: number, b: number, t: number) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** From the lines of back and edge (y runs to the edge). */
const between = (long: number, back: (t: number) => number, edge: (t: number) => number, thick: number, n = 26): Slice[] =>
  steps(n, (t) => [t * long, (edge(t) + back(t)) / 2, Math.max(0.02, (edge(t) - back(t)) / 2), Math.max(0.02, thick * (1 - 0.7 * t) * (t > 0.96 ? (1 - t) / 0.04 : 1))]);
/** A handle: widths at even distances from the guard back to the pommel. */
function grip(m: Maker, from: number, long: number, widths: readonly number[], flat: number, material: number, bend = 0): void {
  m.loft(steps(20, (t) => {
    const f = t * (widths.length - 1);
    const i = Math.min(widths.length - 2, Math.floor(f));
    const w = widths[i] + (widths[i + 1] - widths[i]) * soft(0, 1, f - i);
    const round = t > 0.94 ? Math.sqrt(Math.max(0, 1 - ((t - 0.94) / 0.06) ** 2)) : 1;
    return [from - t * long, bend * t * t, Math.max(0.05, w * round), Math.max(0.05, w * flat * round)];
  }).reverse(), "round", material);
}
const guard = (m: Maker, x: number, half: number, wide: number, thick: number, material: number, bow = 0, knob = 1.7) =>
  m.loft(steps(22, (t) => {
    const y = t * 2 - 1;
    const e = Math.abs(y);
    const end = e > 0.8 ? knob * Math.sqrt(Math.max(0, 1 - ((e - 0.88) / 0.12) ** 2)) : 1;
    return [y * half, x + bow * y * y, Math.max(0.05, wide * Math.max(end, e > 0.88 ? 0 : 0.8)), Math.max(0.05, thick * Math.max(end, e > 0.88 ? 0 : 0.8))];
  }), "round", material, true);
const pin = (m: Maker, x: number, z: number) => {
  m.loft(steps(5, (t) => [x - 3.4 + t * 6.8, 0, Math.sqrt(Math.max(0.0001, 1 - (t * 2 - 1) ** 2)) * 3.4, z + Math.sqrt(Math.max(0.0001, 1 - (t * 2 - 1) ** 2)) * 3]), "round", IRON);
};

function carving(m: Maker): Mesh {
  m.loft(between(128, (t) => -9 + 9 * soft(0.5, 1.02, t) ** 1.5, (t) => 12 * (1 - t ** 5) + 0.6 * (1 - t), 2.4), "one", STEEL);
  m.loft([[-9, 0, 8, 6.4], [-1, 0, 9.6, 6], [3, 0, 9, 4.4], [4, 0, 8, 2.4]], "round", BRASS);
  grip(m, -8, 66, [8, 9.2, 8, 8.4, 11.6], 0.72, WOOD, 3);
  pin(m, -2, 4.6);
  return m.done(128, -74);
}
function dagger(m: Maker): Mesh {
  m.loft(steps(24, (t) => [t * 124, 0, Math.max(0.02, 10.5 * (1 - t ** 2.2) * (1 - 0.18 * t)), Math.max(0.02, 3.6 * (1 - 0.8 * t) * (t > 0.96 ? (1 - t) / 0.04 : 1))]), "two", STEEL);
  guard(m, -3, 27, 3.4, 4.2, BRASS, 5);
  grip(m, -6, 50, [5.4, 7.4, 7, 5], 0.86, WIRE);
  m.ball(-61, 8.4, BRASS, 0.86);
  pin(m, -3, 4.4);
  return m.done(124, -68);
}
function stiletto(m: Maker): Mesh {
  m.loft(steps(20, (t) => [t * 142, 0, Math.max(0.02, 5 * (1 - t ** 1.5)), Math.max(0.02, 4 * (1 - t ** 1.5))]), "two", STEEL);
  guard(m, -3, 20, 2.8, 3.6, STEEL, -2, 1.9);
  grip(m, -6, 50, [4.6, 6.6, 5.4, 6.8, 4.6], 0.96, HORN);
  m.ball(-59, 5, STEEL, 1.2);
  pin(m, -3, 4);
  return m.done(142, -65);
}
function bowie(m: Maker): Mesh {
  m.loft(between(126, (t) => -12 + (t > 0.58 ? 12.4 * Math.sqrt((t - 0.58) / 0.42) * 0.9 + 1.2 * soft(0.8, 1, t) : 0), (t) => 15 * (1 - t ** 4.4) + 0.4, 3), "one", STEEL);
  guard(m, -3, 23, 3.6, 5, BRASS, -3, 1.4);
  grip(m, -6, 66, [7.4, 9.6, 8, 9, 7.8, 11.4, 10], 0.8, HORN, 7);
  pin(m, -3, 5);
  return m.done(126, -72);
}
function crescent(m: Maker): Mesh {
  m.loft(steps(28, (t) => [t * 116 - 4 * Math.sin(t * 3), 24 * Math.sin(t * Math.PI * 0.62) - 24 * t * 0.92, Math.max(0.02, 13 * (1 - t ** 2) + 1.4 * Math.sin(Math.PI * t)), Math.max(0.02, 3.6 * (1 - 0.8 * t))]), "two", STEEL);
  m.loft([[-10, 0, 9, 7], [-4, 0, 15, 7.4], [2, 0, 15.6, 6.2], [5, 0, 13.6, 3.6]], "round", BRASS);
  grip(m, -9, 46, [9, 6.8, 6.6, 9, 14.5], 0.62, HORN);
  m.loft([[-58, 0, 13, 7.4], [-55, 0, 15.6, 9], [-52, 0, 13.6, 8.4]], "round", BRASS);
  pin(m, -3, 6);
  return m.done(112, -58);
}
function boning(m: Maker): Mesh {
  m.loft(between(112, (t) => -5.6 + 4.4 * soft(0.1, 1, t) + 1.2 * soft(0.86, 1, t), (t) => 7 * (1 - 0.35 * soft(0, 0.4, t)) * (1 - t ** 6), 1.9), "one", STEEL);
  m.loft([[-7, 0, 6, 5.4], [-1, 0, 7, 5.4], [2, 0, 6, 3]], "round", STEEL);
  grip(m, -6, 64, [6.2, 7.8, 7.2, 8.2, 9], 0.74, HORN);
  pin(m, -2, 4);
  return m.done(112, -70);
}
function broad(m: Maker): Mesh {
  m.loft(steps(24, (t) => [t * 126, 0, Math.max(0.02, 13.4 * (1 - 0.12 * t) * (1 - soft(0.58, 1.06, t) ** 1.35)), Math.max(0.02, 3.8 * (1 - 0.7 * t) * (t > 0.96 ? (1 - t) / 0.04 : 1))]), "two", STEEL);
  m.loft([[-7, 0, 11, 6], [-2, 0, 14.6, 6.4], [2, 0, 14.4, 5]], "round", IRON);
  grip(m, -6, 44, [10, 6.8, 6.8, 11, 15], 0.6, WOOD);
  m.loft([[-55, 0, 9, 7], [-50, 0, 15, 8], [-47, 0, 12.5, 7]], "round", BRASS);
  pin(m, -2, 6);
  return m.done(126, -55);
}
function wavy(m: Maker): Mesh {
  m.loft(steps(52, (t) => [t * 136, 6.4 * Math.sin(t * Math.PI * 5.4) * (1 - 0.72 * t) * soft(0, 0.12, t), Math.max(0.02, (8.4 + 9 * Math.exp(-t * 16)) * (1 - t ** 1.9)), Math.max(0.02, 3.2 * (1 - 0.7 * t))]), "two", STEEL);
  m.loft([[-9, 0, 5.4, 5.4], [-5, 0, 8.4, 7.6], [0, 0, 7.4, 6]], "round", BRASS);
  grip(m, -8, 50, [5.6, 6.2, 8.4, 9.6, 8, 5], 0.84, WOOD, 18);
  pin(m, -4, 6);
  return m.done(136, -58);
}
/** The harmless one: a thick handle, for the blade has to go somewhere. */
function stage(m: Maker): Mesh {
  m.loft(steps(22, (t) => [t * 100, 0, Math.max(0.02, 9.6 * (1 - 0.1 * t) * (1 - soft(0.7, 1.04, t) ** 1.7)), Math.max(0.02, 3 * (1 - 0.5 * t) * (t > 0.95 ? (1 - t) / 0.05 : 1))]), "two", STEEL);
  guard(m, -3, 31, 3.8, 6, BRASS, 0, 1.6);
  m.loft([[-10, 0, 11, 10], [-6, 0, 13.6, 12], [-2, 0, 12.4, 11]], "round", BRASS);
  grip(m, -8, 88, [11.4, 10.4, 11.4, 10.8, 12], 0.92, RED);
  m.loft([[-54, 0, 11.5, 10.7], [-52, 0, 12.8, 11.8], [-49, 0, 12.8, 11.8], [-47, 0, 11.5, 10.7]], "round", BRASS);
  m.ball(-99, 13, BRASS, 0.7);
  pin(m, -3, 10);
  return m.done(100, -108);
}

export const STAGE = 8;
export const bladesOf = (): Mesh[] => [carving, dagger, stiletto, bowie, crescent, boning, broad, wavy, stage].map((f) => f(new Maker()));
