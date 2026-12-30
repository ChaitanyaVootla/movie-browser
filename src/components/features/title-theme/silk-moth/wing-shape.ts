/**
 * The two wings of our own moth, flat: x out from the body, y forward, 1 = a fore wing's length.
 * Proportions of a large silk moth (Saturniidae), our own outline, bands and rings. Pure.
 */
export type P2 = readonly [number, number];

export interface WingShape {
  /** Corner points; a smooth curve runs through them. The margin (worn in scallops) is points `from`..`to`. */
  points: readonly P2[];
  from: number;
  to: number;
  /** Where the veins and bands fan out from. */
  hub: P2;
  /** Angles of the veins about the hub, degrees, from the front backwards. */
  veins: readonly number[];
  /** Depth of a scallop between two veins. */
  scallop: number;
  /** What its sheet covers: left, bottom, width, height. */
  box: readonly [number, number, number, number];
}

export const FORE: WingShape = {
  points: [
    [0, 0.05], [0.1, 0.115], [0.27, 0.185], [0.46, 0.226], [0.64, 0.222], [0.8, 0.178], [0.92, 0.108], [0.992, 0.02], [0.985, -0.05],
    [0.925, -0.125], [0.85, -0.215], [0.77, -0.305], [0.68, -0.395], [0.6, -0.445], [0.5, -0.42], [0.36, -0.33], [0.2, -0.215], [0.05, -0.11],
  ],
  from: 7,
  to: 13,
  hub: [-0.12, 0.1],
  veins: [9, 4, -0.5, -5, -9.5, -14, -19, -24.5, -30.5, -37],
  scallop: 0.024,
  box: [-0.04, -0.5, 1.08, 0.78],
};

export const HIND: WingShape = {
  points: [
    [0, 0.05], [0.12, 0.085], [0.3, 0.04], [0.47, -0.08], [0.6, -0.23], [0.665, -0.37], [0.655, -0.48], [0.59, -0.585], [0.49, -0.67], [0.37, -0.725],
    [0.24, -0.74], [0.12, -0.7], [0.045, -0.6], [0.01, -0.42], [-0.01, -0.18],
  ],
  from: 5,
  to: 12,
  hub: [-0.02, 0.12],
  veins: [-27, -36, -43.5, -51, -58.5, -66, -74, -83],
  scallop: 0.032,
  box: [-0.06, -0.8, 0.78, 0.92],
};
export const WINGS = [FORE, HIND] as const;

/** The pale ring on the hind wing. */
export const RING = { x: 0.315, y: -0.375, r: 0.158, wide: 0.036 } as const;
/** The three clear panes of the fore wing: middle and half size along and across the vein. */
export const PANES = [
  { q: 0.545, a: -7.3, long: 0.062, wide: 0.02 },
  { q: 0.535, a: -11.9, long: 0.075, wide: 0.024 },
  { q: 0.52, a: -16.6, long: 0.056, wide: 0.021 },
] as const;

/** A smooth closed curve through the points (Catmull-Rom), `n` steps between two of them. Each entry carries its point number. */
export function outline(points: readonly P2[], n = 14): { x: number; y: number; at: number }[] {
  const out: { x: number; y: number; at: number }[] = [];
  const m = points.length;
  for (let i = 0; i < m; i++) {
    const [a, b, c, d] = [points[(i + m - 1) % m], points[i], points[(i + 1) % m], points[(i + 2) % m]];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push({ x: f(0), y: f(1), at: i + t });
    }
  }
  return out;
}

export const degrees = (shape: WingShape, x: number, y: number): number => (Math.atan2(y - shape.hub[1], x - shape.hub[0]) * 180) / Math.PI;

/** How far between two veins an angle lies (0 at a vein, 1 at the next) and which. */
export function cell(shape: WingShape, angle: number): { i: number; f: number } {
  const v = shape.veins;
  if (angle >= v[0]) return { i: -1, f: 0.5 };
  for (let i = 0; i < v.length - 1; i++) if (angle > v[i + 1]) return { i, f: (v[i] - angle) / (v[i] - v[i + 1]) };
  return { i: v.length - 1, f: 0.5 };
}

/** The worn outline: between two veins the margin is eaten in. */
export function scalloped(shape: WingShape): { x: number; y: number }[] {
  return outline(shape.points).map((p) => {
    if (p.at < shape.from || p.at > shape.to) return p;
    const { i, f } = cell(shape, degrees(shape, p.x, p.y));
    if (i < 0 || i >= shape.veins.length - 1) return p;
    const uneven = 0.75 + 0.5 * Math.abs(Math.sin(i * 5.3 + 1));
    const [dx, dy] = [p.x - shape.hub[0], p.y - shape.hub[1]];
    const k = 1 - (shape.scallop * uneven * Math.sin(Math.PI * f) ** 1.4) / Math.hypot(dx, dy);
    return { x: shape.hub[0] + dx * k, y: shape.hub[1] + dy * k };
  });
}

/** How far the margin is from the hub at an angle; beside the margin the last value goes on. Table per half degree from -100 to 40. */
export function reachTable(shape: WingShape): Float32Array {
  const table = new Float32Array(281);
  const edge = outline(shape.points).filter((p) => p.at >= shape.from && p.at <= shape.to);
  const polar = edge.map((p) => ({ a: degrees(shape, p.x, p.y), r: Math.hypot(p.x - shape.hub[0], p.y - shape.hub[1]) })).sort((p, q) => p.a - q.a);
  for (let i = 0; i < table.length; i++) {
    const a = i / 2 - 100;
    const k = polar.findIndex((p) => p.a >= a);
    if (k <= 0) table[i] = k === 0 ? polar[0].r : polar[polar.length - 1].r;
    else {
      const [p, q] = [polar[k - 1], polar[k]];
      table[i] = p.r + ((q.r - p.r) * (a - p.a)) / Math.max(1e-4, q.a - p.a);
    }
  }
  // Smooth, so that the bands do not take the corners of the margin.
  for (let pass = 0; pass < 6; pass++) for (let i = 1; i < table.length - 1; i++) table[i] = (table[i - 1] + 2 * table[i] + table[i + 1]) / 4;
  return table;
}
export const reachAt = (table: Float32Array, angle: number): number => {
  const i = Math.max(0, Math.min(table.length - 1.001, (angle + 100) * 2));
  const k = Math.floor(i);
  return table[k] + (table[k + 1] - table[k]) * (i - k);
};
