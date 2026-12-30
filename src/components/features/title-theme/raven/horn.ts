/** The hard parts in the head's own space: both halves of the bill, the inside of the mouth and the eyes. Built once. Pure. */

/** Floats per vertex: point, normal, part. */
export const HORN_FLOATS = 7;
export const PART = { upper: 0, lower: 1, mouth: 2, eye: 3 } as const;

/** One eye in the head's space (the shader knows it too). */
export const EYE = { x: 0.056, y: 0.026, z: 0.069, r: 0.0245 } as const;

export interface Horn {
  points: Float32Array;
  index: Uint16Array;
  /** First index of the lower bill (its own matrix) and how many there are; the head's parts come first. */
  jawFrom: number;
}

const ALONG = 13;
const ROUND = 14;
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Upper bill: a heavy ridge that runs flat, then drops into a small hook. */
const upperRing = (t: number) => ({
  x: 0.085 + 0.225 * t,
  top: 0.05 + 0.006 * Math.sin(Math.min(1, t * 1.9) * Math.PI * 0.5) - 0.082 * t ** 3.1,
  low: -0.01 - 0.003 * t - 0.022 * t ** 8,
  wide: 0.034 * (1 - t ** 1.5) ** 0.75 * (1 - 0.25 * t) + 0.0012,
});
/** Lower bill, from the hinge: straight, then up at the chin. */
const lowerRing = (t: number) => ({
  x: 0.01 + 0.205 * t,
  top: 0.002 - 0.004 * t,
  low: -0.034 + 0.012 * smooth(0.45, 1, t) + 0.016 * t ** 4,
  wide: 0.031 * (1 - t ** 1.7) ** 0.7 * (1 - 0.2 * t) + 0.001,
});

export function buildHorn(): Horn {
  const points: number[] = [];
  const index: number[] = [];
  const loft = (at: (t: number) => { x: number; top: number; low: number; wide: number }, part: number, narrowTop: number) => {
    const first = points.length / HORN_FLOATS;
    for (let j = 0; j <= ALONG; j++) {
      const t = j / ALONG;
      const r = at(t);
      const next = at(Math.min(1, t + 0.02));
      const prev = at(Math.max(0, t - 0.02));
      for (let i = 0; i <= ROUND; i++) {
        const a = (i / ROUND) * Math.PI * 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const half = (r.top - r.low) / 2;
        const flat = c < 0 ? Math.abs(c) ** 0.6 * -1 : c;
        const w = r.wide * (1 - narrowTop * 0.3 * c);
        // The slope along the bill tips the normal forward or back.
        const slope = ((c > 0 ? next.top - prev.top : next.low - prev.low) / Math.max(1e-4, next.x - prev.x)) * (c > 0 ? 1 : -1);
        const [nx, ny, nz] = [-slope * Math.abs(c) + (r.wide - next.wide) * 6 * Math.abs(s), c * r.wide * 1.15 + 1e-5, s * half];
        const l = Math.hypot(nx * 0.03, ny, nz) || 1;
        points.push(r.x, (r.top + r.low) / 2 + half * flat, w * s, (nx * 0.03) / l, ny / l, nz / l, part);
      }
    }
    for (let j = 0; j < ALONG; j++) {
      for (let i = 0; i < ROUND; i++) {
        const a = first + j * (ROUND + 1) + i;
        index.push(a, a + 1, a + ROUND + 1, a + ROUND + 1, a + 1, a + ROUND + 2);
      }
    }
  };
  loft(upperRing, PART.upper, 1);
  for (const side of [-1, 1]) {
    const first = points.length / HORN_FLOATS;
    const [cx, cy, cz, r] = [EYE.x, EYE.y, EYE.z * side, EYE.r];
    const n = 12;
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const [a, b] = [(j / n) * Math.PI, (i / n) * Math.PI * 2];
        const v = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
        points.push(cx + v[0] * r, cy + v[1] * r, cz + v[2] * r, v[0], v[1], v[2], PART.eye);
      }
    }
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const a = first + j * (n + 1) + i;
        index.push(a, a + 1, a + n + 1, a + n + 1, a + 1, a + n + 2);
      }
    }
  }
  const jawFrom = index.length;
  loft(lowerRing, PART.lower, -0.6);
  return { points: new Float32Array(points), index: new Uint16Array(index), jawFrom };
}

/** One capsule along y (0..1), radius 1: position with the end it belongs to. */
export function capsuleGrid(round = 9): { points: Float32Array; index: Uint16Array } {
  const points: number[] = [];
  const index: number[] = [];
  // Rounded at both ends: (share along, share of the radius, reach past the end).
  const rows = [[0, 0.02, -1], [0, 0.72, -0.7], [0, 1, 0], [1, 1, 0], [1, 0.72, 0.7], [1, 0.02, 1]];
  for (const [t, r, past] of rows) for (let i = 0; i <= round; i++) points.push(((i % round) / round) * Math.PI * 2, t, r, past);
  for (let j = 0; j < rows.length - 1; j++) {
    for (let i = 0; i < round; i++) {
      const a = j * (round + 1) + i;
      index.push(a, a + 1, a + round + 1, a + round + 1, a + 1, a + round + 2);
    }
  }
  return { points: new Float32Array(points), index: new Uint16Array(index) };
}
