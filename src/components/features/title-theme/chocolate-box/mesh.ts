/** The solid things as triangles: chocolates in halves with what lies on them, paper cups. Pure numbers for the graphics card. */
import { createRng, type Rng } from "../kit";
import type { V3 } from "./solid";
import { BOX, cellAt, outline, PART, section, SORTS, type Sort } from "./sorts";

/** Place (3), way out (3), own coordinates (2), what it is of (1). */
export const FLOATS = 9;
export interface Mesh {
  data: number[];
  index: number[];
}
export const newMesh = (): Mesh => ({ data: [], index: [] });

/** Built a row at a time, between the page's own work. */
export type Work<T = void> = Generator<void, T, void>;

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a);
  return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0];
};
const TAU = Math.PI * 2;

/** A sheet of points, `at(u, v)`, joined up. Its way out comes from its own slopes. `flip` turns it inside out. */
export function* sheet(mesh: Mesh, across: number, along: number, stuff: number, flip: boolean, at: (u: number, v: number) => V3, own: (u: number, v: number) => readonly [number, number] = (u, v) => [u, v]): Work {
  const first = mesh.data.length / FLOATS;
  const e = 1e-3;
  const s = flip ? -1 : 1;
  for (let j = 0; j <= along; j++) {
    for (let i = 0; i <= across; i++) {
      const [u, v] = [i / across, j / along];
      const p = at(u, v);
      const du = minus(at(Math.min(1, u + e), v), at(Math.max(0, u - e), v));
      const dv = minus(at(u, Math.min(1, v + e)), at(u, Math.max(0, v - e)));
      const n = unit(cross(du, dv));
      mesh.data.push(...p, n[0] * s, n[1] * s, n[2] * s, ...own(u, v), stuff);
    }
    yield;
  }
  const row = across + 1;
  for (let j = 0; j < along; j++) {
    for (let i = 0; i < across; i++) {
      const a = first + j * row + i;
      mesh.index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
    }
  }
}

/** The outside of a chocolate: `a` round it, `t` from the middle of the top over the edge to the middle of the foot. */
export function skin(s: Sort, which: number, a: number, t: number): V3 {
  const [r, y] = section(s, t);
  let k = r * outline(s, a);
  let high = y;
  // Poured, not turned: never quite even.
  k *= 1 + 0.012 * Math.sin(3 * a + which) + 0.008 * Math.sin(5 * a + which * 2.3);
  if (s.topping === "swirl" && t < 0.6) {
    // Piped through a star: grooves that wind up to a small bent tip.
    const u = t / 0.6;
    const groove = Math.abs(Math.sin(3.5 * a + (1 - u) * 3.4));
    k *= 1 + 0.2 * (Math.sqrt(groove) - 0.62) * Math.min(1, u * 2.4);
    high += 0.022 * (groove - 0.5) * Math.min(1, u * 3) * (1 - u);
    const bend = (1 - u) ** 5;
    return [Math.cos(a) * k * 1 + 0.03 * bend, high - 0.02 * bend, Math.sin(a) * k];
  }
  if (t < 0.7) high += 0.007 * Math.sin(Math.cos(a) * k * 11 + which) * Math.cos(Math.sin(a) * k * 9 + which * 1.7) * (1 - t / 0.7);
  return [Math.cos(a) * k, high, Math.sin(a) * k];
}

const ROUND = 52;
const DOWN = 46;

/** The broken face of a half: rings from the coat to the middle, each spot knowing how deep it lies. */
function* face(mesh: Mesh, s: Sort, which: number, half: 0 | 1): Work {
  const edge: (readonly [z: number, y: number])[] = [];
  for (let j = 0; j <= DOWN; j++) edge.push([skin(s, which, Math.PI / 2, j / DOWN)[2], skin(s, which, Math.PI / 2, j / DOWN)[1]]);
  for (let j = DOWN - 1; j > 0; j--) edge.push([skin(s, which, -Math.PI / 2, j / DOWN)[2], skin(s, which, -Math.PI / 2, j / DOWN)[1]]);
  const middle: readonly [number, number] = [0, s.h * 0.48];
  const rings = [1, 0.95, 0.89, 0.82, 0.74, 0.62, 0.46, 0.28, 0.12, 0];
  const depth = (z: number, y: number) => {
    let best = 9;
    for (let i = 0; i < edge.length; i++) {
      const [az, ay] = edge[i];
      const [bz, by] = edge[(i + 1) % edge.length];
      const [dz, dy] = [bz - az, by - ay];
      const t = Math.max(0, Math.min(1, ((z - az) * dz + (y - ay) * dy) / (dz * dz + dy * dy || 1)));
      best = Math.min(best, Math.hypot(z - az - dz * t, y - ay - dy * t));
    }
    return best;
  };
  const first = mesh.data.length / FLOATS;
  const out = half === 0 ? -1 : 1;
  const stuff = which * 2 + half + PART.cut / 16;
  for (const k of rings) {
    for (const [ez, ey] of edge) {
      const [z, y] = [middle[0] + (ez - middle[0]) * k, middle[1] + (ey - middle[1]) * k];
      // Broken, not cut: the same bumps on both halves, one the other's cast.
      const x = (1 - k) * 0.05 * Math.sin(z * 15 + which) * Math.cos(y * 17 + which * 2) + (k < 1 ? 0.008 * Math.sin(z * 61) * Math.sin(y * 53) : 0);
      mesh.data.push(x, y, z, out, 0, 0, k === 1 ? 0 : depth(z, y), 0, stuff);
    }
    yield;
  }
  const n = edge.length;
  for (let r = 0; r + 1 < rings.length; r++) {
    for (let i = 0; i < n; i++) {
      const [a, b] = [first + r * n + i, first + r * n + ((i + 1) % n)];
      mesh.index.push(a, b, a + n, b, b + n, a + n);
    }
  }
}

/** A crooked little box: a crumb of nut, a flake, a crystal. */
function chip(mesh: Mesh, rng: Rng, at: V3, size: V3, stuff: number): void {
  const [a, b, c] = [rng() * TAU, rng() * TAU, rng() * TAU];
  const x = unit([Math.cos(a) * Math.cos(b), Math.sin(b) * 0.7, Math.sin(a) * Math.cos(b)]);
  const y = unit(cross(x, unit([Math.sin(c), Math.cos(c), 0.3])));
  const z = cross(x, y);
  const corner: V3[] = [];
  for (let i = 0; i < 8; i++) {
    const v: V3 = [(i & 1 ? 1 : -1) * size[0] * (0.6 + 0.6 * rng()), (i & 2 ? 1 : -1) * size[1] * (0.6 + 0.6 * rng()), (i & 4 ? 1 : -1) * size[2] * (0.6 + 0.6 * rng())];
    corner.push([at[0] + x[0] * v[0] + y[0] * v[1] + z[0] * v[2], at[1] + x[1] * v[0] + y[1] * v[1] + z[1] * v[2], at[2] + x[2] * v[0] + y[2] * v[1] + z[2] * v[2]]);
  }
  const own = rng();
  for (const [p, q, r, s] of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]] as const) {
    const first = mesh.data.length / FLOATS;
    let n = unit(cross(minus(corner[q], corner[p]), minus(corner[s], corner[p])));
    const m = minus(corner[p], at);
    if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) n = [-n[0], -n[1], -n[2]];
    for (const k of [p, q, r, s]) mesh.data.push(...corner[k], ...n, own, 0, stuff);
    mesh.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
}

/** Something round lying on top: `shape(a, b)` is how far it reaches in a direction (a round it, b up from its middle). */
function* lump(mesh: Mesh, at: V3, size: V3, yaw: number, stuff: number, rows: number, shape: (a: number, b: number) => number, own: (a: number, b: number) => number): Work {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  yield* sheet(mesh, rows * 2, rows, stuff, false, (u, v) => {
    const [a, b] = [u * TAU, (0.5 - v) * Math.PI];
    const k = shape(a, b);
    const [x, y, z] = [Math.cos(a) * Math.cos(b) * size[0] * k, Math.sin(b) * size[1] * k, Math.sin(a) * Math.cos(b) * size[2] * k];
    return [at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c];
  }, (u, v) => [own(u * TAU, (0.5 - v) * Math.PI), 0]);
}

function* topping(mesh: Mesh, s: Sort, which: number, rng: Rng): Work {
  const on = (x: number, part: number) => which * 2 + (x >= 0 ? 0 : 1) + part / 16;
  if (s.topping === "hazel") {
    yield* lump(mesh, [0.035, s.h + 0.1, 0.01], [0.135, 0.135, 0.135], 0.4, on(1, PART.hazel), 22, (a, b) => 1 + 0.16 * Math.max(0, Math.sin(b)) ** 6 + 0.012 * Math.sin(a * 9) * Math.cos(b), () => 0);
  } else if (s.topping === "almond") {
    yield* lump(mesh, [0.02, s.h + 0.075, 0.0], [0.24, 0.06, 0.125], 0.35, on(1, PART.almond), 24, (a, b) => 1 - 0.17 * (1 - Math.cos(a)) * Math.abs(Math.sin(a)) + 0.012 * Math.sin(a * 22 + b * 3), () => 0);
  } else if (s.topping === "walnut") {
    // Two lobes of thick rounded folds across it, a deep furrow along the middle.
    const furrow = (a: number, b: number) => Math.exp(-((Math.sin(a) * Math.cos(b)) ** 2) / 0.011);
    const fold = (a: number, b: number) => {
      const [x, y, z] = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)];
      const w = Math.sin(x * 5.4 + (z > 0 ? 0.7 : 2.1) + 1.25 * Math.sin(Math.abs(z) * 5.5 + y * 2.2 + (z > 0 ? 0 : 1.3)));
      return Math.abs(w) ** 0.55;
    };
    yield* lump(mesh, [0.02, s.h + 0.08, 0.0], [0.285, 0.14, 0.2], -0.3, on(1, PART.walnut), 52,
      (a, b) => (0.8 + 0.2 * fold(a, b)) * (1 - 0.34 * furrow(a, b)) * (1 - 0.1 * Math.cos(a) ** 8),
      (a, b) => fold(a, b) * (1 - furrow(a, b)));
  } else if (s.topping === "green" || s.topping === "berry" || s.topping === "salt") {
    const [many, size, part, far] = s.topping === "green" ? [64, 0.03, PART.green, 0.8] : s.topping === "berry" ? [30, 0.018, PART.berry, 0.7] : [17, 0.021, PART.salt, 0.62];
    for (let i = 0; i < many; i++) {
      const [a, r] = [rng() * TAU, Math.sqrt(rng()) * far * (s.topping === "green" ? 1 : 0.95)];
      // Where the top is that far out.
      let t = 0.02;
      while (t < 0.6 && section(s, t)[0] < r) t += 0.01;
      const p = skin(s, which, a, t);
      const k = size * (0.45 + 0.85 * rng());
      const box: V3 = s.topping === "salt" ? [k, k * 0.8, k] : [k, k * 0.55, k * 0.75];
      if (Math.abs(p[0]) > k * 0.7) chip(mesh, rng, [p[0], p[1] + k * 0.3, p[2]], box, on(p[0], part));
      if (i % 12 === 0) yield;
    }
  } else if (s.topping === "coconut") {
    for (let i = 0; i < 270; i++) {
      const p = skin(s, which, rng() * TAU, 0.88 * (Math.acos(1 - 1.86 * rng()) / 2.65));
      const k = 0.03 * (0.5 + rng());
      if (Math.abs(p[0]) > 0.02) chip(mesh, rng, [p[0] * 1.03, p[1] + 0.004, p[2] * 1.03], [k * 1.5, k * 0.16, k * 0.6], on(p[0], PART.coconut));
      if (i % 12 === 0) yield;
    }
  }
}

/** Every chocolate, in two halves that part at x = 0: the coats, and all that is not coat. */
export function* chocolates(): Work<{ coats: Mesh; rest: Mesh }> {
  const [mesh, rest] = [newMesh(), newMesh()];
  for (let which = 0; which < SORTS.length; which++) {
    const s = SORTS[which];
    for (const half of [0, 1] as const) {
      const from = half === 0 ? -Math.PI / 2 : Math.PI / 2;
      yield* sheet(mesh, ROUND, DOWN, which * 2 + half, true, (u, v) => skin(s, which, from + u * Math.PI, v), (_u, v) => [0, v]);
      yield* face(rest, s, which, half);
    }
    yield* topping(rest, s, which, createRng(40 + which));
  }
  return { coats: mesh, rest };
}

/** The pleated papers, each cut for its own chocolate, standing in the box. */
export const PLEATS = 36;
export const CUP_HIGH = 0.33;
export function* cups(): Work<Mesh> {
  const mesh = newMesh();
  for (let which = 0; which < SORTS.length; which++) {
    const s = SORTS[which];
    // A cup keeps softer corners than what lies in it.
    const soft: Sort = { ...s, square: Math.min(3.4, s.square), rx: s.rx * (s.square > 4 ? 1.05 : 1), rz: s.rz * (s.square > 4 ? 1.05 : 1) };
    const steps = PLEATS * 6;
    const [cx, cz] = cellAt(which);
    yield* sheet(mesh, steps, 5, which, true, (u, v) => {
      const a = u * TAU;
      const fold = u * PLEATS;
      const zig = 1 - 4 * Math.abs(fold - Math.floor(fold) - 0.5);
      const uneven = 0.5 + 0.5 * Math.sin(Math.floor(fold) * 2.4 + which);
      const k = outline(soft, a) * 1.02 + 0.012 + 0.078 * v + (0.008 + 0.03 * v) * zig * (0.8 + 0.3 * uneven);
      return [cx + Math.cos(a) * k, BOX.floor + 0.008 + v * (CUP_HIGH + 0.016 * uneven), cz + Math.sin(a) * k];
    }, (u, v) => [u * PLEATS, v]);
    // Its bottom, seen once it is empty.
    yield* sheet(mesh, 24, 2, which, true, (u, v) => {
      const k = outline(soft, u * TAU) * 1.03 * Math.max(0.001, v);
      return [cx + Math.cos(u * TAU) * k, BOX.floor + 0.007, cz + Math.sin(u * TAU) * k];
    }, () => [0.12, 0.22]);
  }
  return mesh;
}
