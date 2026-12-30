/**
 * One sleeping pod as a mesh (pure), metres: x across, y up from the floor, z to the front. A white shell with a thick
 * rim, a padded hollow with rings of light, a domed glass lid in a thin metal frame, a foot. The lid's parts carry a flag.
 */

/** Numbers a corner has: place 3, normal 3, two of its own (see each part), what it is, how open to the light. */
export const CORNER = 10;
/** What a corner belongs to; LID is added to what swings with the lid. */
export const PART = { shell: 0, metal: 1, hollow: 2, light: 3, dark: 4, rim: 5 } as const;
export const LID = 10;

type Spot = readonly [number, number, number];
export interface Mesh {
  points: Float32Array;
  order: Uint32Array;
}
export interface PodMesh {
  body: Mesh;
  glass: Mesh;
}

/** The opening: half width, half height, how square, and where its middle lies. */
export const OPENING = { wide: 0.44, high: 0.98, square: 3, middle: 1.26 } as const;
/** The lid turns about this upright line, on the pod's own left. */
export const HINGE = { x: -0.43, z: 0.03 } as const;

const TAU = Math.PI * 2;
const power = (x: number, p: number) => Math.sign(x) * Math.abs(x) ** p;

/** A place on the opening's outline, `out` metres outside it; a little broader at the shoulders. */
export function outline(turn: number, out = 0): readonly [x: number, y: number] {
  const p = 2 / OPENING.square;
  const [c, s] = [power(Math.cos(turn), p), power(Math.sin(turn), p)];
  return [(OPENING.wide + out) * c * (1 + 0.05 * s), OPENING.middle + (OPENING.high + out) * s];
}

/** How far the glass stands out at `far` (0 middle .. 1 edge). */
export const dome = (far: number) => 0.05 + 0.24 * (1 - Math.min(1, far) ** 2) ** 0.62;

class Builder {
  readonly points: number[] = [];
  readonly order: number[] = [];
  sheet(rows: readonly number[], cols: number, part: number, at: (row: number, turn: number) => Spot, own: (row: number, turn: number, p: Spot) => readonly [number, number, number], flip = 1): void {
    const wide = cols + 1;
    const spot = rows.map((r) => Array.from({ length: cols }, (_, j) => at(r, (j / cols) * TAU)));
    const first = this.points.length / CORNER;
    rows.forEach((r, i) => {
      for (let j = 0; j <= cols; j++) {
        const get = (a: number, b: number) => spot[Math.min(rows.length - 1, Math.max(0, a))][(b + cols) % cols];
        const [p, a, b, c, d] = [get(i, j), get(i - 1, j), get(i + 1, j), get(i, j - 1), get(i, j + 1)];
        const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], d[0] - c[0], d[1] - c[1], d[2] - c[2]];
        const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx].map((v) => v * flip);
        const l = Math.hypot(n[0], n[1], n[2]);
        const [nx, ny, nz] = l > 1e-9 ? [n[0] / l, n[1] / l, n[2] / l] : [0, 0, 1];
        const [s, t, open] = own(r, (j / cols) * TAU, p);
        this.points.push(p[0], p[1], p[2], nx, ny, nz, s, t, part, open);
        if (i < rows.length - 1 && j < cols) {
          const o = first + i * wide + j;
          this.order.push(o, o + 1, o + wide, o + 1, o + wide + 1, o + wide);
        }
      }
    });
  }
  mesh(): Mesh {
    return { points: new Float32Array(this.points), order: new Uint32Array(this.order) };
  }
}

const even = (n: number, from = 0, to = 1) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

/** `fine`: pieces round the opening; far pods need few. */
export function podMesh(fine: number): PodMesh {
  const b = new Builder();
  const some = Math.max(6, Math.round(fine / 8));
  const share = (turn: number) => turn / TAU;
  // The back: deep and round, with a shoulder where the rim sits.
  b.sheet(even(some + 4), fine, PART.shell, (u, t) => {
    const a = u * Math.PI * 0.5;
    const [x, y] = outline(t, 0.05);
    const r = Math.cos(a) ** 0.42;
    return [x * r, OPENING.middle + (y - OPENING.middle) * r, -0.02 - 0.5 * Math.sin(a)];
  }, (u, t, p) => [share(t), p[1], 0.55 + 0.45 * Math.min(1, p[1] / 0.7)], -1);
  // The rim: a thick rounded band.
  b.sheet(even(some + 6, 0, TAU), fine, PART.rim, (q, t) => {
    const [x, y] = outline(t, 0.036 + 0.044 * power(Math.cos(q), 0.55));
    return [x, y, 0.012 + 0.05 * power(Math.sin(q), 0.5)];
  }, (q, t) => [share(t), Math.sin(q), 0.8 + 0.2 * Math.sin(q)], -1);
  // Warm metal between rim and hollow.
  b.sheet(even(12, 0, TAU), fine, PART.metal, (q, t) => {
    const [x, y] = outline(t, -0.03 + 0.018 * Math.cos(q));
    return [x, y, 0.014 + 0.014 * Math.sin(q)];
  }, (q, t) => [share(t), Math.sin(q), 0.8], -1);
  // The hollow, padded in rows; the rings of light lie in its seams (the shader knows their heights).
  b.sheet(even(some + 6), fine, PART.hollow, (u, t) => {
    const a = u * Math.PI * 0.5;
    const [x, y] = outline(t, -0.05);
    const r = Math.cos(a) ** 0.42;
    return [x * r, OPENING.middle + (y - OPENING.middle) * r, 0.04 - 0.34 * Math.sin(a)];
  }, (u, t, p) => [p[0], p[1], 0.35 + 0.65 * (1 - u) ** 0.5]);
  // The foot: a heavy block the pod is sunk into, with a line of light round it and a white collar.
  const plan = (t: number, wide: number, deep: number): Spot => [wide * power(Math.cos(t), 0.55), 0, -0.2 - deep * power(Math.sin(t), 0.55)];
  const block = (list: readonly (readonly [y: number, wide: number])[], part: number) =>
    b.sheet(list.map((_, i) => i), Math.max(24, fine >> 1), part, (i, t) => {
      const [x, , z] = plan(t, list[i][1], list[i][1] * 0.8);
      return [x, list[i][0], z];
    }, (i, t) => [share(t), list[i][0], 0.4 + list[i][0] * 1.2]);
  block([[0, 0.5], [0.055, 0.5], [0.07, 0.485], [0.072, 0.455], [0.1, 0.455]], PART.dark);
  block([[0.078, 0.462], [0.082, 0.468], [0.094, 0.468], [0.098, 0.462]], PART.light);
  block([[0.1, 0.455], [0.102, 0.488], [0.112, 0.498], [0.24, 0.482], [0.33, 0.452], [0.375, 0.41], [0.39, 0.34], [0.39, 0.05]], PART.shell);
  // The lid's own frame, and a flat grip on the side that opens.
  b.sheet(even(fine > 50 ? 20 : 12, 0, TAU), fine, PART.metal + LID, (q, t) => {
    const [x, y] = outline(t, -0.028 + 0.0185 * power(Math.cos(q), 0.7));
    return [x, y, 0.053 + 0.021 * power(Math.sin(q), 0.7)];
  }, (q, t) => [share(t), Math.sin(q), 1], -1);
  const body = b.mesh();

  const g = new Builder();
  g.sheet([0.001, 0.15, 0.3, 0.45, 0.58, 0.7, 0.8, 0.87, 0.92, 0.955, 0.98, 1].slice(fine > 50 ? 0 : 1), fine, LID, (far, t) => {
    const [x, y] = outline(t, -0.0475);
    return [x * far, OPENING.middle + (y - OPENING.middle) * far, dome(far)];
  }, (far, _t, p) => [p[0], p[1], far], -1);
  return { body, glass: g.mesh() };
}

/** The rings of light in the hollow, metres over the floor. */
export const RINGS = [0.5, 0.87, 1.24, 1.61, 1.98] as const;
