/**
 * Our own long hilt for a blade at both ends, as a mesh: blackened steel with bright rings and two grips of dark red leather, the same
 * on both sides of the ring that joins it. One unit = its whole length, y runs from one mouth (0) to the other (1), x and z across.
 * Nine floats a corner: place, normal, and (y of the upper half, angle, material). Pure.
 */
export const MATTER = { steel: 0, brass: 1, leather: 2, black: 3, throat: 4, body: 5, collar: 6, bar: 7 } as const;
type Matter = (typeof MATTER)[keyof typeof MATTER];

/** The turned outline: height, radius, what the piece ABOVE this point is made of; `soft` = no edge here. */
type Ring = readonly [y: number, r: number, matter: Matter, soft?: 1];
const M = MATTER;
/** From the ring in the middle up to the mouth. */
const HALF: readonly Ring[] = [
  [0.5, 0.056, M.brass],
  [0.511, 0.056, M.brass],
  [0.5135, 0.0465, M.black],
  [0.521, 0.0465, M.body],
  [0.524, 0.0505, M.body],
  [0.645, 0.0505, M.body],
  [0.648, 0.0465, M.black],
  [0.655, 0.0465, M.brass],
  [0.657, 0.0545, M.brass],
  [0.668, 0.0545, M.brass],
  [0.67, 0.0475, M.leather],
  [0.69, 0.0495, M.leather, 1],
  [0.735, 0.0515, M.leather, 1],
  [0.78, 0.0495, M.leather, 1],
  [0.8, 0.0475, M.brass],
  [0.802, 0.0545, M.brass],
  [0.813, 0.0545, M.brass],
  [0.815, 0.037, M.black],
  [0.822, 0.037, M.black],
  [0.823, 0.0505, M.black],
  [0.831, 0.0505, M.black],
  [0.832, 0.037, M.black],
  [0.84, 0.037, M.black],
  [0.841, 0.0505, M.black],
  [0.849, 0.0505, M.black],
  [0.85, 0.037, M.black],
  [0.858, 0.037, M.steel],
  [0.86, 0.049, M.steel],
  [0.872, 0.049, M.collar],
  [0.875, 0.044, M.collar],
  [0.9, 0.0445, M.collar, 1],
  [0.94, 0.048, M.collar, 1],
  [0.985, 0.0565, M.collar],
  [1.0, 0.057, M.collar],
  [1.0, 0.043, M.throat],
  [0.95, 0.035, M.throat, 1],
  [0.93, 0.033, M.throat],
  [0.93, 0.0, M.throat],
];
/** Both ends: the lower half is the upper one turned round. */
export const OUTLINE: readonly Ring[] = [...HALF.slice(1).map(([y, r, , soft], i): Ring => [1 - y, r, HALF[i][2], soft]).reverse(), ...HALF];
const upper = (y: number): number => Math.max(y, 1 - y);
const ROUND = 56;
/** The mouth is cut at a slant, like a quill. */
const slant = (y: number, a: number): number => {
  const up = Math.max(0, (upper(y) - 0.93) / 0.07) ** 2 * 0.022 * Math.cos(a);
  return y > 0.5 ? y + up : y - up;
};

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
        out.push(ring[1] * s, slant(ring[0], ang), ring[1] * c, nn[0] * s, nn[1], nn[0] * c, upper(ring[0]), ang, p[2]);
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
      out.push(w * c + r * s, y + h, -w * s + r * c, nw * c + nr * s, nh, -nw * s + nr * c, upper(y + h), ang + w / 0.05, matter);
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
  // A thumb's slider in its slot and a flat bar down the other side, on each half.
  for (const side of [1, -1]) {
    const y = (up: number) => 0.5 + side * (up - 0.5);
    block(y(0.566), 0.013, 0.0105, 0.045, 0.061, 0, M.brass);
    block(y(0.583), 0.05, 0.0075, 0.045, 0.0575, 1.75, M.bar);
    block(y(0.54), 0.005, 0.011, 0.045, 0.0605, 1.75, M.brass);
    block(y(0.627), 0.005, 0.011, 0.045, 0.0605, 1.75, M.brass);
  }
  return new Float32Array(out);
}
