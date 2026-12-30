/** The case as triangles: two leather shells, brass, a stitched grip, the lining and the sheet of light. Pure numbers. */
import type { V3 } from "./view";
import { CORNER, EDGE, FOOT, HANDLE_X, HANDLE_Y, HASP_Y, HX, HZ, INSET, LATCH_X, LID, PARTS, RIM } from "./shape";

/** What a spot is made of; the shader knows them by number. */
export const STUFF = { wall: 0, lidWall: 1, top: 2, brass: 3, plate: 4, grip: 5, lining: 6, light: 7, under: 8 } as const;
/** Place (3), way out (3), along (3), own coordinates (2), stuff and part (2). */
export const FLOATS = 13;
export interface Mesh {
  data: number[];
  index: number[];
}
export type Work<T = void> = Generator<void, T, void>;

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

interface Spot {
  x: number;
  z: number;
  nx: number;
  nz: number;
  s: number;
}
/** Once round a rectangle with round corners, from the middle of its front (+z); `s` counts the way, 0 there. */
function round(hx: number, hz: number, r: number, steps: number, along: number): Spot[] {
  const spots: Spot[] = [];
  const [ix, iz] = [hx - r, hz - r];
  let s = 0;
  const put = (x: number, z: number, nx: number, nz: number) => {
    const last = spots[spots.length - 1];
    if (last) s += Math.hypot(x - last.x, z - last.z);
    spots.push({ x, z, nx, nz, s });
  };
  const line = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number) => {
    for (let i = 0; i <= along; i++) put(x0 + ((x1 - x0) * i) / along, z0 + ((z1 - z0) * i) / along, nx, nz);
  };
  const bend = (cx: number, cz: number, from: number) => {
    for (let i = 1; i < steps; i++) {
      const a = from - (Math.PI / 2) * (i / steps);
      put(cx + r * Math.cos(a), cz + r * Math.sin(a), Math.cos(a), Math.sin(a));
    }
  };
  line(0, hz, ix, hz, 0, 1);
  bend(ix, iz, Math.PI / 2);
  line(hx, iz, hx, -iz, 1, 0);
  bend(ix, -iz, 0);
  line(ix, -hz, -ix, -hz, 0, -1);
  bend(-ix, -iz, -Math.PI / 2);
  line(-hx, -iz, -hx, iz, -1, 0);
  bend(-ix, iz, -Math.PI);
  line(-ix, hz, 0, hz, 0, 1);
  return spots;
}

interface Ring {
  /** In from the outside, height, and how the way out leans (0 = sideways, 1 = up, -1 = down). */
  o: number;
  y: number;
  up: number;
}
type To = (p: V3) => V3;
const asIs: To = (p) => p;

/** A shell: the outline taken through rings of the profile. `close` fills the last ring. */
function* shell(mesh: Mesh, spots: readonly Spot[], rings: readonly Ring[], stuff: number, part: number, o: { close?: number; to?: To; turn?: To; own?: (s: Spot, r: Ring) => readonly [number, number] } = {}): Work {
  const { to = asIs, turn = asIs, own = (s, r) => [s.s, r.y] } = o;
  const first = mesh.data.length / FLOATS;
  const n = spots.length;
  for (const r of rings) {
    const side = Math.sqrt(1 - r.up * r.up);
    for (const s of spots) {
      mesh.data.push(...to([s.x - s.nx * r.o, r.y, s.z - s.nz * r.o]), ...turn([s.nx * side, r.up, s.nz * side]), ...turn([s.nz, 0, -s.nx]), ...own(s, r), stuff, part);
    }
    yield;
  }
  for (let j = 0; j + 1 < rings.length; j++)
    for (let i = 0; i + 1 < n; i++) {
      const a = first + j * n + i;
      mesh.index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
  if (o.close === undefined) return;
  // The flat inside: own coordinates are the place itself.
  const last = rings[rings.length - 1];
  const up: V3 = [0, Math.sign(last.up), 0];
  const at = mesh.data.length / FLOATS;
  mesh.data.push(...to([0, last.y, 0]), ...turn(up), ...turn([1, 0, 0]), 0, 0, o.close, part);
  for (const s of spots) {
    const [x, z] = [s.x - s.nx * last.o, s.z - s.nz * last.o];
    mesh.data.push(...to([x, last.y, z]), ...turn(up), ...turn([1, 0, 0]), x, z, o.close, part);
  }
  for (let i = 0; i + 1 < n; i++) mesh.index.push(at, at + 1 + i, at + 2 + i);
}

/** A round edge from the wall into the flat, going up (1) or, for the lower edge, coming from it (-1). */
function edge(y: number, r: number, way: 1 | -1, steps = 5): Ring[] {
  const rings: Ring[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (Math.PI / 2) * (way > 0 ? i / steps : 1 - i / steps);
    rings.push({ o: r * (1 - Math.cos(a)), y: y - way * r * (1 - Math.sin(a)), up: way * Math.min(1, Math.sin(a)) });
  }
  return rings;
}

/** A small plate lying on the front: `x`, `y` its middle, `z` where its back is, `deep` how far it stands out. */
function* plate(mesh: Mesh, part: number, stuff: number, x: number, y: number, z: number, w: number, h: number, deep: number, r: number, bevel: number): Work {
  const to: To = (p) => [x + p[0], y - p[2], z + p[1]];
  const turn: To = (p) => [p[0], -p[2], p[1]];
  yield* shell(mesh, round(w / 2, h / 2, r, 6, 1), [{ o: 0, y: 0, up: 0 }, ...edge(deep, bevel, 1, 3)], stuff, part, { close: stuff, to, turn, own: (s) => [s.x, -s.z] });
}

/** A tube along a path; `thick(t)` its half width sideways and in depth. */
function* tube(mesh: Mesh, part: number, stuff: number, path: readonly V3[], thick: (t: number) => readonly [number, number], closed = false): Work {
  const around = 14;
  const first = mesh.data.length / FLOATS;
  let way = 0;
  for (let i = 0; i < path.length; i++) {
    const [a, b] = closed ? [path[(i + path.length - 2) % (path.length - 1)], path[(i + 1) % (path.length - 1)]] : [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]];
    const t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const out: V3 = Math.abs(t[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
    const side = unit(cross(out, t));
    const front = cross(t, side);
    const [w, d] = thick(i / (path.length - 1));
    if (i) way += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]);
    for (let k = 0; k <= around; k++) {
      const u = (k / around) * Math.PI * 2;
      const [c, s] = [Math.cos(u), Math.sin(u)];
      const n = unit([(side[0] * c) / w + (front[0] * s) / d, (side[1] * c) / w + (front[1] * s) / d, (side[2] * c) / w + (front[2] * s) / d]);
      mesh.data.push(...path[i].map((v, j) => v + side[j] * c * w + front[j] * s * d), ...n, ...t, way, k / around, stuff, part);
    }
    yield;
  }
  const row = around + 1;
  for (let j = 0; j + 1 < path.length; j++)
    for (let k = 0; k < around; k++) {
      const a = first + j * row + k;
      mesh.index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
    }
}

const loop = (x: number, y: number, z: number, r: number): V3[] =>
  Array.from({ length: 21 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2;
    return [x, y + r * Math.cos(a), z + r * Math.sin(a)] as const;
  });

export function* caseMesh(): Work<Mesh> {
  const mesh: Mesh = { data: [], index: [] };
  const out = round(HX, HZ, CORNER, 9, 6);
  const { base, lid, handle } = PARTS;
  const lip = 0.007;

  // The lower shell, its brass rim, and the light that fills it.
  yield* shell(mesh, out, [...edge(FOOT, EDGE, -1), { o: 0, y: RIM - lip, up: 0 }], STUFF.wall, base);
  yield* shell(mesh, out, [{ o: EDGE, y: FOOT, up: -1 }], STUFF.under, base, { close: STUFF.under });
  yield* shell(mesh, out, [{ o: 0.003, y: RIM - lip, up: 0 }, { o: 0.003, y: RIM - 0.002, up: 0 }, { o: 0.005, y: RIM, up: 1 }, { o: INSET, y: RIM, up: 1 }, { o: INSET, y: RIM - 0.02, up: 0.2 }], STUFF.brass, base);
  yield* shell(mesh, out, [{ o: INSET, y: RIM - 0.006, up: 1 }], STUFF.light, base, { close: STUFF.light });
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const to: To = (p) => [x * (HX - 0.05) + p[0], p[1], z * (HZ - 0.05) + p[2]];
    yield* shell(mesh, round(0.014, 0.014, 0.0139, 4, 1), [{ o: 0, y: 0, up: 0 }, { o: 0, y: FOOT + 0.004, up: 0 }], STUFF.under, base, { to });
  }

  // The lid.
  const high = RIM + LID;
  yield* shell(mesh, out, [{ o: 0, y: RIM + lip, up: 0 }, ...edge(high, EDGE, 1)], STUFF.lidWall, lid, { close: STUFF.top });
  yield* shell(mesh, out, [{ o: INSET, y: RIM + 0.02, up: -0.2 }, { o: INSET, y: RIM + 0.0005, up: -1 }, { o: 0.005, y: RIM + 0.0005, up: -1 }, { o: 0.003, y: RIM + 0.0025, up: 0 }, { o: 0.003, y: RIM + lip, up: 0 }], STUFF.brass, lid);
  yield* shell(mesh, out, [{ o: INSET, y: RIM + 0.012, up: -1 }], STUFF.lining, lid, { close: STUFF.lining });

  // The latches: a plate with its keyhole and its button on the base, a hasp that hangs from the lid.
  for (const [x, part] of [[-LATCH_X, PARTS.left], [LATCH_X, PARTS.right]] as const) {
    yield* plate(mesh, base, STUFF.plate, x, RIM - 0.043, HZ, 0.098, 0.056, 0.0065, 0.01, 0.0022);
    yield* plate(mesh, base, STUFF.brass, x - 0.031, RIM - 0.043, HZ + 0.0065, 0.02, 0.03, 0.0065, 0.004, 0.002);
    yield* plate(mesh, base, STUFF.brass, x + 0.031, RIM - 0.043, HZ + 0.0065, 0.02, 0.03, 0.0065, 0.004, 0.002);
    yield* plate(mesh, lid, STUFF.brass, x, RIM + HASP_Y + 0.004, HZ, 0.058, 0.03, 0.005, 0.006, 0.002);
    const pin: V3[] = [-1, -0.98, 0.98, 1].map((k) => [x + k * 0.026, RIM + HASP_Y, HZ + 0.0095] as const);
    yield* tube(mesh, lid, STUFF.brass, pin, (t) => (t < 0.01 || t > 0.99 ? [0.0004, 0.0004] : [0.0058, 0.0058]));
    yield* plate(mesh, part, STUFF.brass, x, RIM + HASP_Y - 0.029, HZ + 0.0125, 0.036, 0.056, 0.005, 0.006, 0.002);
    yield* plate(mesh, part, STUFF.brass, x, RIM + HASP_Y - 0.05, HZ + 0.0175, 0.03, 0.008, 0.005, 0.0035, 0.002);
  }

  // The grip on its two brass rings.
  const z = HZ + 0.02;
  const grip = Array.from({ length: 41 }, (_, i): V3 => {
    const t = (i / 40) * 2 - 1;
    const x = HANDLE_X * Math.sin((t * Math.PI) / 2) * (1 - 0.02 * t * t);
    const drop = 0.056 * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 5)) + 0.004 * (1 - t * t);
    return [x, HANDLE_Y - 0.012 - drop, z + 0.006 * (1 - t * t)];
  });
  yield* tube(mesh, handle, STUFF.grip, grip, (t) => {
    const u = Math.abs(t * 2 - 1);
    const w = 0.0086 + 0.0065 * (1 - u ** 6);
    return [w, w * 0.86];
  });
  for (const side of [-1, 1]) {
    const x = side * HANDLE_X * 0.98;
    yield* tube(mesh, handle, STUFF.brass, loop(x, HANDLE_Y - 0.008, z - 0.001, 0.0125), () => [0.0032, 0.0032], true);
    yield* plate(mesh, base, STUFF.brass, x, HANDLE_Y, HZ, 0.034, 0.042, 0.005, 0.007, 0.002);
    yield* tube(mesh, base, STUFF.brass, [-1, -0.97, 0.97, 1].map((k) => [x + k * 0.012, HANDLE_Y, HZ + 0.009] as const), (t) => (t < 0.01 || t > 0.99 ? [0.0004, 0.0004] : [0.0052, 0.0052]));
  }
  return mesh;
}
