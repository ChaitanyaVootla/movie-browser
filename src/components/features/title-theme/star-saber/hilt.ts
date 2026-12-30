/**
 * Our own hilt as a mesh: turned from steel, brass and leather like a good hand tool. One unit = its whole length, y runs from the
 * pommel (0) to the mouth (1), x and z across. Nine floats a corner: place, normal, and (y, angle, material). Pure.
 */
export const MATTER = { steel: 0, brass: 1, leather: 2, black: 3, throat: 4, body: 5, collar: 6, bar: 7 } as const;
type Matter = (typeof MATTER)[keyof typeof MATTER];

/** The turned outline: height, radius, what the piece ABOVE this point is made of; `soft` = no edge here. */
type Ring = readonly [y: number, r: number, matter: Matter, soft?: 1];
const M = MATTER;
export const OUTLINE: readonly Ring[] = [
  [0.0, 0.0, M.brass],
  [0.0, 0.034, M.brass, 1],
  [0.004, 0.052, M.brass, 1],
  [0.013, 0.066, M.brass, 1],
  [0.027, 0.074, M.brass, 1],
  [0.042, 0.0765, M.brass],
  [0.046, 0.071, M.black],
  [0.052, 0.071, M.steel],
  [0.055, 0.08, M.steel],
  [0.072, 0.08, M.steel],
  [0.075, 0.073, M.leather],
  [0.1, 0.0755, M.leather, 1],
  [0.15, 0.0795, M.leather, 1],
  [0.21, 0.0815, M.leather, 1],
  [0.27, 0.0815, M.leather, 1],
  [0.33, 0.079, M.leather, 1],
  [0.38, 0.0755, M.leather, 1],
  [0.415, 0.073, M.brass],
  [0.418, 0.084, M.brass],
  [0.432, 0.086, M.brass],
  [0.436, 0.079, M.black],
  [0.443, 0.079, M.brass],
  [0.447, 0.086, M.brass],
  [0.461, 0.084, M.brass],
  [0.465, 0.0755, M.body],
  [0.7, 0.0755, M.body],
  [0.704, 0.071, M.steel],
  [0.716, 0.056, M.black],
  [0.728, 0.056, M.black],
  [0.73, 0.076, M.black],
  [0.741, 0.076, M.black],
  [0.743, 0.056, M.black],
  [0.755, 0.056, M.black],
  [0.757, 0.076, M.black],
  [0.768, 0.076, M.black],
  [0.77, 0.056, M.black],
  [0.782, 0.056, M.black],
  [0.784, 0.074, M.black],
  [0.795, 0.074, M.black],
  [0.797, 0.056, M.brass],
  [0.808, 0.056, M.brass],
  [0.812, 0.068, M.brass],
  [0.824, 0.068, M.collar],
  [0.828, 0.0645, M.collar],
  [0.868, 0.0655, M.collar, 1],
  [0.91, 0.0705, M.collar, 1],
  [0.95, 0.0785, M.collar, 1],
  [0.985, 0.087, M.collar],
  [1.0, 0.0875, M.collar],
  [1.0, 0.067, M.throat],
  [0.93, 0.054, M.throat, 1],
  [0.9, 0.05, M.throat],
  [0.9, 0.0, M.throat],
];
const ROUND = 56;
/** The mouth is cut at a slant, like a quill. */
const slant = (y: number, a: number): number => (y > 0.9 ? y + ((y - 0.9) / 0.1) ** 2 * 0.034 * Math.cos(a) : y);

export const HILT_FLOATS = 9;

export function buildHilt(): Float32Array {
  const out: number[] = [];
  const n = OUTLINE.length;
  const faces = OUTLINE.slice(0, -1).map((p, i) => {
    const q = OUTLINE[i + 1];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [(q[0] - p[0]) / l, -(q[1] - p[1]) / l] as const;
  });
  const normal = (piece: number, end: 0 | 1): readonly [number, number] => {
    const own = faces[piece];
    const at = piece + end;
    const other = end ? piece + 1 : piece - 1;
    if (!OUTLINE[at][3] || other < 0 || other >= n - 1) return own;
    const o = faces[other];
    const [r, y] = [own[0] + o[0], own[1] + o[1]];
    const l = Math.hypot(r, y) || 1;
    return [r / l, y / l];
  };
  for (let i = 0; i < n - 1; i++) {
    const [p, q] = [OUTLINE[i], OUTLINE[i + 1]];
    const [np, nq] = [normal(i, 0), normal(i, 1)];
    for (let k = 0; k < ROUND; k++) {
      const [a, b] = [(k / ROUND) * Math.PI * 2, ((k + 1) / ROUND) * Math.PI * 2];
      const corner = (ring: Ring, nn: readonly [number, number], ang: number) => {
        const [s, c] = [Math.sin(ang), Math.cos(ang)];
        out.push(ring[1] * s, slant(ring[0], ang), ring[1] * c, nn[0] * s, nn[1], nn[0] * c, ring[0], ang, p[2]);
      };
      corner(p, np, a);
      corner(q, nq, a);
      corner(p, np, b);
      corner(p, np, b);
      corner(q, nq, a);
      corner(q, nq, b);
    }
  }
  /** A block with bevelled edges standing on the body at angle `ang`: height, half height, half width, and from which radius to which. */
  const block = (y: number, hy: number, hw: number, r0: number, r1: number, ang: number, matter: Matter) => {
    const [s, c] = [Math.sin(ang), Math.cos(ang)];
    const put = (w: number, h: number, r: number, nw: number, nh: number, nr: number) =>
      out.push(w * c + r * s, y + h, -w * s + r * c, nw * c + nr * s, nh, -nw * s + nr * c, y + h, ang + w / 0.08, matter);
    const quad = (v: readonly (readonly [number, number, number])[], m: readonly [number, number, number]) => {
      for (const i of [0, 1, 2, 0, 2, 3]) put(...v[i], ...m);
    };
    const e = Math.min(hw, hy, r1 - r0) * 0.45;
    const [a, b, t] = [hw - e, hy - e, r1 - e];
    const d = Math.SQRT1_2;
    quad([[-a, -b, r1], [a, -b, r1], [a, b, r1], [-a, b, r1]], [0, 0, 1]);
    quad([[a, -b, r1], [hw, -hy, t], [hw, hy, t], [a, b, r1]], [d, 0, d]);
    quad([[-hw, -hy, t], [-a, -b, r1], [-a, b, r1], [-hw, hy, t]], [-d, 0, d]);
    quad([[-a, b, r1], [a, b, r1], [hw, hy, t], [-hw, hy, t]], [0, d, d]);
    quad([[-hw, -hy, t], [hw, -hy, t], [a, -b, r1], [-a, -b, r1]], [0, -d, d]);
    quad([[hw, -hy, r0], [hw, hy, r0], [hw, hy, t], [hw, -hy, t]], [1, 0, 0]);
    quad([[-hw, -hy, t], [-hw, hy, t], [-hw, hy, r0], [-hw, -hy, r0]], [-1, 0, 0]);
    quad([[-hw, hy, t], [hw, hy, t], [hw, hy, r0], [-hw, hy, r0]], [0, 1, 0]);
    quad([[-hw, -hy, r0], [hw, -hy, r0], [hw, -hy, t], [-hw, -hy, t]], [0, -1, 0]);
  };
  // The thumb's slider in its slot, and a flat bar down one side that holds the collars together.
  block(0.553, 0.021, 0.0165, 0.07, 0.0905, 0, M.brass);
  block(0.5835, 0.112, 0.012, 0.07, 0.086, 1.62, M.bar);
  block(0.487, 0.0085, 0.0175, 0.07, 0.092, 1.62, M.brass);
  block(0.68, 0.0085, 0.0175, 0.07, 0.092, 1.62, M.brass);
  return new Float32Array(out);
}
