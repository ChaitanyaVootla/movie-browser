/** The solid things as triangles: the pan turned from its section, its iron handle, the ring under it, the slices. Pure numbers for the graphics card. */
import type { Rng } from "../kit";
import { CORNER, FLOOR, LEAN, METAL, RIM_Y, SLICES, WALL_LONG, WALL_R, WALL_Y, wallRadius, type SliceDef } from "./shape";

/** What a spot is made of; the shader knows them by number. */
export const STUFF = { copper: 0, tin: 1, iron: 2, rivet: 3, cast: 4, brass: 5 } as const;

/** Place (3), way out (3), own coordinates (2), what it is of or which slice (1). */
export const FLOATS = 9;

export interface Mesh {
  data: number[];
  index: number[];
}

/** Built a row at a time, between the page's own work. */
export type Work<T = void> = Generator<void, T, void>;

type V3 = readonly [number, number, number];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** A sheet of points, `at(u, v)`, joined up. Its way out comes from its own slopes. `flip` turns it inside out. */
export function* sheet(mesh: Mesh, across: number, along: number, stuff: number, flip: boolean, at: (u: number, v: number) => V3, own: (u: number, v: number) => readonly [number, number] = (u, v) => [u, v]): Work {
  const first = mesh.data.length / FLOATS;
  const e = 1e-3;
  for (let j = 0; j <= along; j++) {
    for (let i = 0; i <= across; i++) {
      const [u, v] = [i / across, j / along];
      const p = at(u, v);
      const du = minus(at(u + e, v), at(u - e, v));
      const dv = minus(at(u, Math.min(1, v + e)), at(u, Math.max(0, v - e)));
      const n = unit(cross(du, dv));
      const s = flip ? -1 : 1;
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

const TAU = Math.PI * 2;

/** Hammered by hand and dropped now and then: the wall is not quite round. */
function dent(a: number, y: number): number {
  const up = Math.max(0, y) / RIM_Y;
  return up * (0.006 * Math.sin(2 * a + 0.7) + 0.004 * Math.sin(5 * a + 2.1) - 0.016 * Math.exp(-(((a - 1.95) / 0.16) ** 2)) - 0.012 * Math.exp(-(((a - 4.4) / 0.12) ** 2)));
}

/** The middle line from the middle of the floor to the rim, by its length (0 to 1), and the way across the metal there. */
function section(t: number): { r: number; y: number; nr: number; ny: number } {
  const arc = CORNER * (Math.PI / 2 - LEAN);
  const whole = FLOOR + arc + WALL_LONG;
  let s = t * whole;
  if (s <= FLOOR) return { r: s, y: 0, nr: 0, ny: 1 };
  s -= FLOOR;
  if (s <= arc) {
    const a = s / CORNER;
    return { r: FLOOR + CORNER * Math.sin(a), y: CORNER * (1 - Math.cos(a)), nr: -Math.sin(a), ny: Math.cos(a) };
  }
  s -= arc;
  return { r: WALL_R + s * Math.sin(LEAN), y: WALL_Y + s * Math.cos(LEAN), nr: -Math.cos(LEAN), ny: Math.sin(LEAN) };
}

const ROUND = 112;

function* pan(mesh: Mesh): Work {
  const arc = CORNER * (Math.PI / 2 - LEAN);
  const whole = FLOOR + arc + WALL_LONG;
  const skin = (side: 1 | -1, stuff: number, flip: boolean) =>
    sheet(mesh, ROUND, 26, stuff, flip, (u, v) => {
      // Close together where it bends.
      const t = v < 0.2 ? (v / 0.2) * (FLOOR / whole) : FLOOR / whole + ((v - 0.2) / 0.8) * (1 - FLOOR / whole);
      const p = section(Math.max(1e-4, t));
      const a = u * TAU;
      const r = p.r + side * METAL * p.nr + dent(a, p.y);
      return [Math.cos(a) * r, p.y + side * METAL * p.ny, Math.sin(a) * r];
    }, (u, v) => [u, v]);
  yield* skin(1, STUFF.tin, false);
  yield* skin(-1, STUFF.copper, true);
  // The rim: rolled over, worn bright.
  const top = section(1);
  yield* sheet(mesh, ROUND, 6, STUFF.copper, false, (u, v) => {
    const a = u * TAU;
    const b = v * Math.PI;
    const [c, s] = [Math.cos(b) * METAL, Math.sin(b) * METAL * 1.1];
    const r = top.r + c * top.nr + s * Math.sin(LEAN) + dent(a, top.y);
    return [Math.cos(a) * r, top.y + c * top.ny + s * Math.cos(LEAN), Math.sin(a) * r];
  }, (u) => [u, 2]);
}

/** A dome on a surface: a rivet's head. */
function* head(mesh: Mesh, at: V3, out: V3, r: number, high: number, stuff: number): Work {
  const side = unit(cross(out, [0.13, 0.97, 0.2]));
  const up = cross(side, out);
  yield* sheet(mesh, 14, 5, stuff, true, (u, v) => {
    const a = u * TAU;
    const b = v * 0.5 * Math.PI;
    const [k, h] = [Math.cos(b) * r, Math.sin(b) * high];
    const [c, s] = [Math.cos(a) * k, Math.sin(a) * k];
    return [at[0] + side[0] * c + up[0] * s + out[0] * h, at[1] + side[1] * c + up[1] * s + out[1] * h, at[2] + side[2] * c + up[2] * s + out[2] * h];
  });
}

/** The handle's back, from the plate on the wall to the eye it hangs by: along x, up y; half width and half thickness. */
const HANDLE = [
  [0.965, 0.13, 0.085, 0.03], [1.03, 0.19, 0.075, 0.036], [1.12, 0.32, 0.062, 0.036], [1.25, 0.44, 0.052, 0.032], [1.45, 0.53, 0.047, 0.027],
  [1.75, 0.615, 0.047, 0.023], [2.02, 0.668, 0.053, 0.021], [2.2, 0.69, 0.068, 0.019], [2.32, 0.698, 0.072, 0.018], [2.41, 0.7, 0.05, 0.016], [2.445, 0.7, 0.006, 0.006],
] as const;

function handleAt(t: number): readonly [number, number, number, number] {
  const f = Math.max(0, Math.min(0.99999, t)) * (HANDLE.length - 1);
  const i = Math.floor(f);
  const u = f - i;
  const p = (k: number) => HANDLE[Math.max(0, Math.min(HANDLE.length - 1, k))];
  const at = (k: 0 | 1 | 2 | 3) => {
    const [a, b, c, d] = [p(i - 1)[k], p(i)[k], p(i + 1)[k], p(i + 2)[k]];
    return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
  };
  return [at(0), at(1), at(2), at(3)];
}

function* handle(mesh: Mesh): Work {
  yield* sheet(mesh, 20, 46, STUFF.iron, true, (u, v) => {
    const [x, y, wide, thick] = handleAt(v);
    const [x2, y2] = handleAt(v + 0.01);
    const [x1, y1] = handleAt(v - 0.01);
    const l = Math.hypot(x2 - x1, y2 - y1) || 1;
    const [nx, ny] = [-(y2 - y1) / l, (x2 - x1) / l];
    // A flat bar with round edges.
    const a = u * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const w = Math.sign(c) * Math.abs(c) ** 0.7 * Math.abs(wide);
    const h = Math.sign(s) * Math.abs(s) ** 0.8 * Math.abs(thick);
    return [x + nx * h, y + ny * h, w];
  }, (u, v) => [u, v]);
  // The plate it ends in, bent to the wall, held by three rivets.
  const wall = (a: number, y: number, off: number): V3 => {
    const r = wallRadius(y) + METAL + dent(a, y) + off;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  const PLATE = { wide: 0.31, high: 0.088, y: 0.175 };
  const bean = (u: number, v: number) => {
    const [a, b] = [u * TAU, v];
    const [x, y] = [Math.cos(a) * b, Math.sin(a) * b];
    return { x, y: y * (0.8 + 0.42 * (1 - Math.min(1, Math.abs(x) * 1.3)) + 0.1 * x), r: b };
  };
  yield* sheet(mesh, 36, 8, STUFF.iron, false, (u, v) => {
    const p = bean(u, v);
    return wall(p.x * PLATE.wide, PLATE.y + p.y * PLATE.high, 0.03 * Math.sqrt(Math.max(0, 1 - p.r ** 5)) - 0.002);
  }, (u, v) => [u, v + 3]);
  for (const x of [-0.215, 0, 0.215]) {
    const y = PLATE.y + (x === 0 ? -0.045 : 0.004);
    const at = wall(x, y, 0.026);
    yield* head(mesh, at, unit([Math.cos(x), 0.02, Math.sin(x)]), 0.031, 0.022, STUFF.rivet);
    const r = wallRadius(y) - METAL + dent(x, y);
    yield* head(mesh, [Math.cos(x) * r, y, Math.sin(x) * r], unit([-Math.cos(x), 0.15, -Math.sin(x)]), 0.034, 0.012, STUFF.tin);
  }
}

/** Pan and handle, as one piece: moved together. The handle lies along +x. */
export function* panMesh(): Work<Mesh> {
  const mesh: Mesh = { data: [], index: [] };
  yield* pan(mesh);
  yield* handle(mesh);
  return mesh;
}

/** A bar along a line, round, `thick` across. */
function* rod(mesh: Mesh, points: readonly V3[], thick: (t: number) => number, stuff: number, flat = 1): Work {
  const at = (t: number): V3 => {
    const f = Math.max(0, Math.min(0.99999, t)) * (points.length - 1);
    const i = Math.floor(f);
    const [a, b, u] = [points[i], points[i + 1], f - i];
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  };
  yield* sheet(mesh, 10, (points.length - 1) * 4, stuff, true, (u, v) => {
    const p = at(v);
    const go = unit(minus(at(v + 0.02), at(v - 0.02)));
    const side = unit(cross(go, [0.01, 1, 0.02]));
    const up = cross(side, go);
    const a = u * TAU;
    const [c, s] = [Math.cos(a) * thick(v), Math.sin(a) * thick(v) * flat];
    return [p[0] + side[0] * c + up[0] * s, p[1] + side[1] * c + up[1] * s, p[2] + side[2] * c + up[2] * s];
  });
}

/** The flames come out of the iron ring here. */
export const CROWN = { radius: 0.62, y: 0.25 } as const;

/** An old gas ring of cast iron on four feet, the arms that carry the pan, and its pipe with a brass tap. */
export function* ringMesh(top: number, tapAt: number): Work<Mesh> {
  const mesh: Mesh = { data: [], index: [] };
  yield* sheet(mesh, 72, 14, STUFF.cast, true, (u, v) => {
    const [a, b] = [u * TAU, v * TAU];
    const [c, s] = [Math.cos(b), Math.sin(b)];
    const k = CROWN.radius - 0.03 + Math.sign(c) * Math.abs(c) ** 0.7 * 0.055;
    return [Math.cos(a) * k, 0.205 + Math.sign(s) * Math.abs(s) ** 0.7 * 0.045, Math.sin(a) * k];
  });
  for (let k = 0; k < 4; k++) {
    const a = 0.5 + (k * Math.PI) / 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const on = (r: number, y: number): V3 => [c * r, y, s * r];
    yield* rod(mesh, [on(0.84, 0.006), on(0.79, 0.03), on(0.72, 0.16), on(0.71, top - 0.1), on(0.68, top - 0.032), on(0.58, top - 0.016), on(0.3, top - 0.016)], (t) => (t < 0.08 ? 0.055 : 0.032), STUFF.cast, 1.15);
  }
  const [c, s] = [Math.cos(tapAt), Math.sin(tapAt)];
  const out = (r: number, y: number): V3 => [c * r, y, s * r];
  yield* rod(mesh, [out(0.6, 0.19), out(0.8, 0.13), out(1.1, 0.085), out(1.8, 0.07)], () => 0.036, STUFF.cast);
  yield* rod(mesh, [out(0.98, 0.1), out(1.14, 0.083)], () => 0.062, STUFF.brass);
  yield* rod(mesh, [out(1.06, 0.1), out(1.06, 0.2)], () => 0.022, STUFF.brass);
  yield* rod(mesh, [[c * 1.06 - s * 0.09, 0.205, s * 1.06 + c * 0.09], [c * 1.06 + s * 0.09, 0.205, s * 1.06 - c * 0.09]], () => 0.024, STUFF.brass, 0.7);
  return mesh;
}

/** Two little stems with their leaves in pairs, flat round 0. */
function* sprig(mesh: Mesh, which: number, r: number, rng: Rng): Work {
  const bow = (t: number, k: number): V3 => {
    const x = (t * 2 - 1) * r * 0.92 + (k ? 0.05 : 0);
    return [x, (k ? -0.055 : 0.03) + 0.045 * Math.sin(t * 2.6 + k) * (k ? -1 : 1) * 1.1, 0.004 * Math.sin(t * 7)];
  };
  for (const k of [0, 1]) {
    const line = Array.from({ length: 9 }, (_, i) => bow(i / (k ? 11 : 8), k));
    yield* rod(mesh, line, (t) => 0.0068 * (1 - 0.6 * t), which);
    for (let i = 1; i < 9; i++) {
      const [at, next] = [line[i], line[Math.max(1, i) - 1]];
      const go = Math.atan2(at[1] - next[1], at[0] - next[0]);
      for (const side of [1, -1]) {
        const a = go + side * (0.75 + 0.5 * rng());
        const [long, wide] = [(0.034 + 0.016 * rng()) * (1.15 - 0.06 * i), 0.0125 + 0.004 * rng()];
        const lift = 0.35 * (rng() - 0.35);
        const [c, s] = [Math.cos(a), Math.sin(a)];
        // A small leaf, its edges rolled down.
        yield* sheet(mesh, 6, 6, which, side > 0, (u, v) => {
          const [across, along] = [u * 2 - 1, v];
          const w = wide * Math.sin(Math.PI * Math.min(1, along * 0.93 + 0.07)) ** 0.8 * across;
          const x = along * long;
          return [at[0] + c * x - s * w, at[1] + s * x + c * w, at[2] + 0.006 + lift * x - 0.25 * wide * across * across];
        }, (u, v) => [u, v + 1]);
      }
    }
  }
}

/** A slice's outline (1 = its radius) and the edge of the hole in it, by angle. */
export function outline(def: SliceDef, k: number): { edge: (a: number) => number; hole: ((a: number) => number) | null } {
  const [p, q] = [k * 1.7, k * 2.9];
  if (def.kind === "pepper") {
    const lobes = k % 2 ? 4 : 3;
    const edge = (a: number) => 0.965 + 0.05 * Math.cos(lobes * a + p) + 0.018 * Math.cos(2 * a + q);
    // The walls are thicker where the lobes meet.
    return { edge, hole: (a) => edge(a) - 0.2 - 0.075 * (0.5 - 0.5 * Math.cos(lobes * a + p)) ** 3 - 0.02 * Math.sin(5 * a + q) };
  }
  const amount = def.kind === "tomato" ? 0.02 : 0.014;
  return { edge: (a) => 0.985 + amount * Math.cos(2 * a + p) + amount * 0.6 * Math.cos(5 * a + q) + amount * 0.4 * Math.sin(9 * a + p), hole: null };
}

/** All slices in one mesh, each lying flat round 0 with its axis along z; the last number says which it is, plus 0.5 for its underside. */
export function* sliceMesh(rng: Rng): Work<Mesh> {
  const mesh: Mesh = { data: [], index: [] };
  for (const [i, def] of SLICES.entries()) {
    if (def.kind === "thyme") {
      yield* sprig(mesh, i, def.r, rng);
      continue;
    }
    const { edge, hole } = outline(def, i);
    const [turned, bend] = [rng() * TAU, 0.16 * def.h];
    // Cooked: it does not lie quite flat any more.
    const warp = (a: number, r: number) => bend * r * r * Math.cos(2 * a + turned);
    const inner = (a: number) => (hole ? hole(a) : 0);
    const round = def.kind === "pepper" ? 0.5 : 0.32;
    for (const side of [1, -1] as const) {
      yield* sheet(mesh, 44, hole ? 10 : 9, i + (side < 0 ? 0.5 : 0), side > 0, (u, v) => {
        const a = u * TAU;
        const [r0, r1] = [inner(a), edge(a)];
        // The face, then round the edge to the middle of the skin. A ring does the same inwards.
        const t = hole ? Math.abs(2 * v - 1) : Math.max(0, (v - 0.6) / 0.4);
        const bow = t * Math.PI * 0.5;
        const e = (round * 2.4 * def.h) / def.r;
        const r = hole ? (v < 0.5 ? r0 + e * (1 - Math.sin(bow)) : r1 - e * (1 - Math.sin(bow))) : v < 0.6 ? (v / 0.6) * (r1 - e) + 1e-4 : r1 - e * (1 - Math.sin(bow));
        const z = side * def.h * (1 - (round + (1 - round) * (t > 0.98 ? 1 : 0)) * (1 - Math.cos(bow))) + (t > 0.98 ? 0 : warp(a, r));
        return [Math.cos(a) * r * def.r, Math.sin(a) * r * def.r, t > 0.98 ? 0 : z];
      }, (u, v) => {
        const a = u * TAU;
        const r = hole ? inner(a) / edge(a) + (1 - inner(a) / edge(a)) * v : v < 0.6 ? (v / 0.6) * 0.93 : 0.93 + ((v - 0.6) / 0.4) * 0.07;
        return [Math.cos(a) * r, Math.sin(a) * r];
      });
    }
  }
  return mesh;
}
