/** The two shapes: a finely divided square of paper, and a ballpoint turned on a lathe with its clip. Pure. */
export interface Mesh {
  data: Float32Array;
  index: Uint16Array;
}

export function sheetMesh(n: number): Mesh {
  const data = new Float32Array((n + 1) * (n + 1) * 2);
  const index: number[] = [];
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      data.set([i / n, j / n], (j * (n + 1) + i) * 2);
      if (i < n && j < n) {
        const a = j * (n + 1) + i;
        index.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
      }
    }
  return { data, index: new Uint16Array(index) };
}

const STEEL = 0;
const LACQUER = 1;
export const PEN_LENGTH = 1.6;
/** Distance from the point, radius, material of the band that starts here. In note widths (76 mm). */
const PROFILE: readonly (readonly [number, number, number])[] = [
  [0, 0.001, STEEL], [0.004, 0.006, STEEL], [0.012, 0.008, STEEL], [0.045, 0.012, STEEL], [0.05, 0.02, STEEL], [0.17, 0.043, STEEL], [0.178, 0.047, STEEL], [0.196, 0.047, STEEL], [0.2, 0.044, STEEL],
  [0.204, 0.046, LACQUER], [0.4, 0.05, LACQUER], [0.62, 0.053, LACQUER], [0.84, 0.054, LACQUER], [0.852, 0.052, LACQUER],
  [0.854, 0.057, STEEL], [0.88, 0.057, STEEL], [0.884, 0.053, STEEL],
  [0.888, 0.054, LACQUER], [1.2, 0.053, LACQUER], [1.46, 0.049, LACQUER], [1.476, 0.046, LACQUER],
  [1.478, 0.05, STEEL], [1.51, 0.048, STEEL], [1.522, 0.038, STEEL], [1.524, 0.022, STEEL], [1.585, 0.021, STEEL], [1.598, 0.014, STEEL], [1.6, 0.001, STEEL],
];

/** x and z across, y along the barrel from the point; seven floats a corner: place, normal, material. */
export function penMesh(sides: number): Mesh {
  const data: number[] = [];
  const index: number[] = [];
  for (let k = 0; k < PROFILE.length - 1; k++) {
    const [[y0, r0, m], [y1, r1]] = [PROFILE[k], PROFILE[k + 1]];
    const l = Math.hypot(y1 - y0, r1 - r0) || 1;
    const [nr, ny] = [(y1 - y0) / l, (r0 - r1) / l];
    const base = data.length / 7;
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      data.push(s * r0, y0, c * r0, s * nr, ny, c * nr, m, s * r1, y1, c * r1, s * nr, ny, c * nr, m);
      if (i < sides) {
        const b = base + i * 2;
        index.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }
  }
  // The clip: a sprung steel strip from the cap down the barrel, its end kicked up.
  const strip = [[1.5, 0.05], [1.485, 0.074], [1.3, 0.071], [1.08, 0.062], [1.05, 0.064], [1.03, 0.074]] as const;
  const [half, thick] = [0.0165, 0.009];
  for (let k = 0; k < strip.length - 1; k++) {
    const [[y0, z0], [y1, z1]] = [strip[k], strip[k + 1]];
    const l = Math.hypot(y1 - y0, z1 - z0);
    const [ny, nz] = [(z1 - z0) / l, -(y1 - y0) / l];
    const face = (p: readonly (readonly [number, number, number])[], n: readonly [number, number, number]) => {
      const b = data.length / 7;
      for (const q of p) data.push(...q, ...n, STEEL);
      index.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };
    const t0 = [y0 + ny * thick, z0 + nz * thick] as const;
    const t1 = [y1 + ny * thick, z1 + nz * thick] as const;
    face([[-half, t0[0], t0[1]], [half, t0[0], t0[1]], [half, t1[0], t1[1]], [-half, t1[0], t1[1]]], [0, ny, nz]);
    face([[half, y0, z0], [half, t0[0], t0[1]], [half, t1[0], t1[1]], [half, y1, z1]], [1, 0, 0]);
    face([[-half, y0, z0], [-half, t0[0], t0[1]], [-half, t1[0], t1[1]], [-half, y1, z1]], [-1, 0, 0]);
  }
  return { data: new Float32Array(data), index: new Uint16Array(index) };
}
