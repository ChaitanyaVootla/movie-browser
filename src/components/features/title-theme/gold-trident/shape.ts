/**
 * The trident as a mesh (pure): three barbed tines, a ribbed boss, a fluted socket, twisted wire, rings, a long shaft.
 * Every part is a sheet of points; normals, wear (raised edges) and grime (grooves) come from the points themselves.
 * Space: y runs up the shaft to the points, the boss lies at 0 and the middle point at 1; x is across, z to the front.
 */

/** Numbers a corner has: place 3, normal 3, along and around, open to the sea 0..1, edge (+) or groove (-), material. */
export const CORNER = 11;
export type Spot = readonly [number, number, number];

export interface Shape {
  points: Float32Array;
  order: Uint32Array;
}

/** What it is made of: 0 gold, 1 old dark wire. */
type Stuff = 0 | 1;

const TAU = Math.PI * 2;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const step = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** What stands in the way of the light: from, to, radius, and the part it belongs to. */
const BARS: readonly (readonly [Spot, Spot, number, string])[] = [
  [[0, 0.1, 0], [0, 0.92, 0], 0.045, "middle"],
  [[0.06, 0, 0], [0.2, 0.045, 0], 0.05, "right"],
  [[0.2, 0.045, 0], [0.29, 0.25, 0], 0.042, "right"],
  [[0.29, 0.25, 0], [0.265, 0.78, 0], 0.04, "right"],
  [[-0.06, 0, 0], [-0.2, 0.045, 0], 0.05, "left"],
  [[-0.2, 0.045, 0], [-0.29, 0.25, 0], 0.042, "left"],
  [[-0.29, 0.25, 0], [-0.265, 0.78, 0], 0.04, "left"],
  [[0, -0.02, 0], [0, 0.05, 0], 0.075, "boss"],
  [[0, -3, 0], [0, -0.1, 0], 0.044, "shaft"],
];

/** How far a place is open to the light round it, 1 = quite. */
export function openAt(p: Spot, n: Spot, own: string): number {
  let shut = 0;
  for (const [a, b, r, part] of BARS) {
    if (part === own) continue;
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
    const k = Math.min(1, Math.max(0, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2)));
    const d = [ab[0] * k - ap[0], ab[1] * k - ap[1], ab[2] * k - ap[2]];
    const far = Math.hypot(d[0], d[1], d[2]) + 1e-5;
    const towards = Math.max(0, (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / far + 0.35) / 1.35;
    shut += towards * Math.min(1, (r / far) ** 2) * 1.25;
  }
  return 1 / (1 + 1.5 * shut);
}

/** Work that can stop after every row, so that the page never waits for it. */
type Work<T = void> = Generator<void, T, void>;

class Builder {
  readonly points: number[] = [];
  readonly order: number[] = [];

  /** `rows` places along, `cols` round; `at` gives a place for both. */
  *sheet(part: string, rows: readonly number[], cols: number, stuff: Stuff, at: (along: number, turn: number) => Spot): Work {
    const wide = cols + 1;
    const n = rows.length;
    const place = new Float32Array(n * wide * 3);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j <= cols; j++) place.set(at(rows[i], (j === cols ? 0 : j) / cols * TAU), (i * wide + j) * 3);
      yield;
    }
    const get = (i: number, j: number): Spot => {
      const o = (Math.min(n - 1, Math.max(0, i)) * wide + ((j % cols) + cols) % cols) * 3;
      return [place[o], place[o + 1], place[o + 2]];
    };
    const first = this.points.length / CORNER;
    const along = new Float32Array(wide);
    for (let i = 0; i < n; i++) {
      let around = 0;
      for (let j = 0; j <= cols; j++) {
        const [p, u0, u1, v0, v1] = [get(i, j), get(i - 1, j), get(i + 1, j), get(i, j - 1), get(i, j + 1)];
        const [ux, uy, uz, vx, vy, vz] = [u1[0] - u0[0], u1[1] - u0[1], u1[2] - u0[2], v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]];
        let [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
        const l = Math.hypot(nx, ny, nz) || 1;
        [nx, ny, nz] = [nx / l, ny / l, nz / l];
        // Below its neighbours' middle: a groove. Above it: an edge that hands and sand have rubbed.
        const [mx, my, mz] = [(u0[0] + u1[0] + v0[0] + v1[0]) / 4 - p[0], (u0[1] + u1[1] + v0[1] + v1[1]) / 4 - p[1], (u0[2] + u1[2] + v0[2] + v1[2]) / 4 - p[2]];
        const gap = (Math.hypot(ux, uy, uz) + Math.hypot(vx, vy, vz)) / 4 + 1e-5;
        const bend = -(mx * nx + my * ny + mz * nz) / gap;
        if (i > 0) along[j] += Math.hypot(p[0] - u0[0], p[1] - u0[1], p[2] - u0[2]);
        if (j > 0) around += Math.hypot(p[0] - v0[0], p[1] - v0[1], p[2] - v0[2]);
        this.points.push(p[0], p[1], p[2], nx, ny, nz, along[j], around, openAt(p, [nx, ny, nz], part), bend, stuff);
        if (i < n - 1 && j < cols) {
          const c = first + i * wide + j;
          this.order.push(c, c + 1, c + wide, c + 1, c + wide + 1, c + wide);
        }
      }
      yield;
    }
  }
}

/** Evenly spaced rows through `[to, how many]` pieces. */
function rows(from: number, ...pieces: readonly (readonly [to: number, n: number])[]): number[] {
  const out = [from];
  for (const [to, n] of pieces) {
    const start = out[out.length - 1];
    for (let i = 1; i <= n; i++) out.push(mix(start, to, i / n));
  }
  return out;
}

export interface Blade {
  /** Where the head begins and ends on the tine. */
  from: number;
  to: number;
  /** Half its width at the barbs, half its thickness there, and how far the barbs hang back. */
  wide: number;
  thick: number;
  back: number;
}

/** Half width, half thickness, how pointed the section is, and how far its edges lie back, at `t` along a tine. */
export function section(t: number, stem: (t: number) => number, b: Blade): readonly [wide: number, thick: number, sharp: number, back: number] {
  const r = stem(t);
  if (t <= b.from) return [r, r * 0.92, 1, 0];
  const flare = b.from + 0.035;
  if (t < flare) {
    const k = step(b.from, flare, t);
    return [mix(r, b.wide, k), mix(r * 0.92, b.thick, k), mix(1, 2.35, k), b.back * k];
  }
  const k = Math.min(1, (t - flare) / (b.to - flare));
  // A leaf: full behind the barbs, then hollow towards the point.
  const leaf = (1 - k) * (1 + 0.62 * k * (1 - k));
  return [b.wide * leaf + 0.0012, b.thick * (1 - k) ** 0.72 + 0.0012, 2.35, b.back * Math.max(0, 1 - k * 2.3) ** 1.5];
}

const MIDDLE: Blade = { from: 0.585, to: 1, wide: 0.104, thick: 0.037, back: 0.092 };
const SIDE: Blade = { from: 0.665, to: 1, wide: 0.082, thick: 0.031, back: 0.07 };
/** The way of the right tine: out of the boss, round, up, a little in and out again. */
const WAY: readonly (readonly [number, number])[] = [[0, 0.022], [0.1, -0.004], [0.2, 0.036], [0.27, 0.142], [0.293, 0.3], [0.28, 0.47], [0.262, 0.62], [0.266, 0.75], [0.284, 0.875]];

/** Place and direction on that way, t 0..1. */
export function onWay(t: number): readonly [x: number, y: number, dx: number, dy: number] {
  const f = Math.min(0.99999, Math.max(0, t)) * (WAY.length - 1);
  const i = Math.floor(f);
  const k = f - i;
  const at = (j: number) => WAY[Math.min(WAY.length - 1, Math.max(0, j))];
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const both = [0, 1].map((m) => {
    const [p, q, r] = [c[m] - a[m], 2 * a[m] - 5 * b[m] + 4 * c[m] - d[m], 3 * b[m] - a[m] - 3 * c[m] + d[m]];
    return [0.5 * (2 * b[m] + p * k + q * k * k + r * k ** 3), 0.5 * (p + 2 * q * k + 3 * r * k * k)];
  });
  const l = Math.hypot(both[0][1], both[1][1]) || 1;
  return [both[0][0], both[1][0], both[0][1] / l, both[1][1] / l];
}

/** A tine's skin: across it `a`, to the front `b`; a fine groove runs down the front of the stem. */
function skin(t: number, turn: number, stem: (t: number) => number, blade: Blade): readonly [a: number, b: number, back: number] {
  const [wide, thick, sharp, back] = section(t, stem, blade);
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const groove = t < blade.from ? 0.2 * Math.exp(-((c / 0.2) ** 2)) * step(0.16, 0.24, t) * (1 - step(blade.from - 0.06, blade.from - 0.02, t)) : 0;
  // A head is two hollow faces to a ridge, with a bevel ground along its edge.
  const head = (sharp - 1) / 1.35;
  const u = Math.abs(c);
  const faces = 0.84 * (1 - u) ** 1.22 + 0.16 * Math.min(1, (1 - u) / 0.15);
  const a = wide * c;
  return [a, thick * Math.sign(s) * mix(Math.abs(s), faces, head) * (1 - groove), back * u ** 1.25];
}

/** Half a circle standing on a line: how high the wire is at `x` (0..1 from one gap to the next). */
const wire = (x: number) => Math.sqrt(Math.max(0, 1 - (2 * (x - Math.floor(x)) - 1) ** 2));

function* pieces(): Work<Shape> {
  const b = new Builder();
  const middle = (t: number) => mix(0.047, 0.034, step(0.05, 0.5, t)) + 0.012 * step(0.545, 0.585, t);
  yield* b.sheet("middle", rows(0.03, [0.5, 16], [0.58, 8], [0.63, 14], [0.8, 14], [0.98, 14], [1, 5]), 44, 0, (y, turn) => {
    const [a, z, back] = skin(y, turn, middle, MIDDLE);
    return [a, y - back, z];
  });
  const side = (t: number) => mix(0.058, 0.033, step(0.12, 0.55, t)) + 0.01 * step(0.63, 0.665, t);
  for (const hand of [1, -1]) {
    yield* b.sheet(hand > 0 ? "right" : "left", rows(0.02, [0.6, 52], [0.66, 8], [0.71, 14], [0.98, 26], [1, 5]), 40, 0, (t, turn) => {
      const [x, y, dx, dy] = onWay(t);
      const [a, z, back] = skin(t, hand > 0 ? turn : Math.PI - turn, side, SIDE);
      // The outer barb is the longer one.
      const out = a * (a > 0 ? 1.12 : 0.86);
      return [hand * (x + dy * out - dx * back), y - dx * out - dy * back, z];
    });
  }
  const lathe = (part: string, list: readonly number[], cols: number, stuff: Stuff, r: (y: number, turn: number) => number) =>
    b.sheet(part, list, cols, stuff, (y, turn) => {
      const far = r(y, turn);
      return [far * Math.cos(turn), y, -far * Math.sin(turn)];
    });
  // The boss that holds all three: a ribbed bud.
  yield* lathe("boss", rows(0.118, [0.09, 6], [-0.044, 30]), 112, 0, (y, turn) => {
    const k = (0.118 - y) / 0.162;
    const bud = 0.036 + 0.05 * Math.sin(Math.PI * Math.min(1, k * 1.04)) ** 0.8;
    return bud * (1 + 0.085 * (Math.abs(Math.cos(turn * 7)) ** 0.7 - 0.6) * Math.sin(Math.PI * k));
  });
  const ring = (y: number, far: number, r: number, twist = 0) =>
    b.sheet("shaft", rows(0, [TAU, twist ? 14 : 12]), twist ? 132 : 40, 0, (small, turn) => {
      const rr = r * (1 + (twist ? 0.2 * (Math.abs(Math.sin((turn * twist + small * 1.6) / 2)) ** 0.6 - 0.7) : 0));
      const out = far + rr * Math.cos(-small);
      return [out * Math.cos(turn), y + rr * Math.sin(-small), -out * Math.sin(turn)];
    });
  yield* ring(-0.056, 0.05, 0.02);
  yield* ring(-0.09, 0.052, 0.013, 26);
  // The socket: hollow flutes between sharp ribs.
  yield* lathe("shaft", rows(-0.1, [-0.115, 3], [-0.31, 24], [-0.325, 3]), 96, 0, (y, turn) => {
    const k = step(-0.1, -0.125, y) * (1 - step(-0.3, -0.322, y));
    return mix(0.058, 0.045, step(-0.1, -0.32, y)) * (1 - k * 0.13 * Math.sin(turn * 6) ** 2);
  });
  yield* ring(-0.335, 0.05, 0.016, 24);
  yield* ring(-0.362, 0.047, 0.012);
  // Old wire, wound tight.
  const turns = 0.0235;
  yield* lathe("shaft", rows(-0.37, [-0.86, 230]), 36, 1, (y, turn) => 0.0405 + 0.0125 * wire(y / turns + turn / TAU));
  yield* ring(-0.868, 0.047, 0.012);
  yield* ring(-0.892, 0.05, 0.016, 24);
  // The long shaft, beaten round by hand: never quite even.
  yield* lathe("shaft", rows(-0.9, [-3.9, 110]), 28, 0, (y, turn) => 0.0415 + 0.0011 * Math.sin(y * 19 + 2.1 * Math.sin(turn)) + 0.0009 * Math.sin(turn * 3 + y * 31));
  for (const y of [-1.52, -2.2, -2.9]) {
    yield* ring(y - 0.03, 0.043, 0.011);
    yield* ring(y, 0.046, 0.017, 22);
    yield* ring(y + 0.03, 0.043, 0.011);
  }
  return { points: new Float32Array(b.points), order: new Uint32Array(b.order) };
}

let made: Shape | null = null;
let work: Work<Shape> | null = null;
const goOn = () => {
  work ??= pieces();
  const row = work.next();
  if (!row.done) return;
  made = row.value;
  work = null;
};
/** Makes it row by row while the shaders are still being linked. */
export function* readyShape(): Work {
  while (!made) {
    goOn();
    yield;
  }
}
/** The trident; what is not made yet is made now. */
export function shapeNow(): Shape {
  while (!made) goOn();
  return made;
}

/** The three points, in the trident's own space. */
export const TIPS: readonly Spot[] = [[0, 1, 0], [0.284, 0.875, 0], [-0.284, 0.875, 0]];

/** Places on its skin where bubbles like to sit: hollows and undersides first. `pick` gives 0..1. */
export function seats(shape: Shape, n: number, pick: () => number): Float32Array {
  const out = new Float32Array(n * 6);
  const all = shape.points.length / CORNER;
  for (let i = 0; i < n; i++) {
    let best = -9;
    for (let k = 0; k < 5; k++) {
      const o = Math.floor(pick() * all) * CORNER;
      const p = shape.points;
      if (p[o + 1] < -1.7) continue;
      const likes = -p[o + 9] * 2 - p[o + 4] * 0.5 + (1 - p[o + 8]) + pick() * 0.5;
      if (likes <= best) continue;
      best = likes;
      out.set(p.subarray(o, o + 6), i * 6);
    }
  }
  return out;
}
