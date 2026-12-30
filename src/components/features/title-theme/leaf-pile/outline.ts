/**
 * The leaves as shapes: maple, plane, beech and birch drawn after nature, each one bent, torn and lopsided in its own
 * way. Pure. Leaf space: the stalk joins the blade at (0, 0), the tip points to (0, 1), the stalk hangs below.
 */
import { between } from "../kit";

export type Species = "maple" | "plane" | "beech" | "birch";
export type P = readonly [x: number, y: number];

export interface Vein {
  /** From thick to thin. */
  points: P[];
  width: number;
}

export interface LeafShape {
  species: Species;
  /** The blade's rim, closed. */
  rim: P[];
  veins: Vein[];
  /** The stalk, from the blade outwards. */
  stalk: P[];
  /** Bites, tears and holes: centre and radius. */
  holes: (readonly [x: number, y: number, r: number])[];
}

/** Right half of the rim from the stalk to the tip; `1` marks a sharp tooth, `0` a notch. */
const HALF: Record<"maple" | "plane", readonly (readonly [number, number, 0 | 1])[]> = {
  maple: [
    [0.05, -0.045, 0], [0.21, -0.12, 1], [0.25, -0.03, 0], [0.53, -0.11, 1], [0.43, 0.05, 0], [0.55, 0.13, 1], [0.34, 0.17, 0],
    [0.49, 0.2, 0], [0.71, 0.21, 1], [0.66, 0.33, 0], [0.89, 0.5, 1], [0.67, 0.53, 0], [0.66, 0.68, 1], [0.48, 0.58, 0], [0.225, 0.47, 0],
    [0.26, 0.6, 0], [0.42, 0.73, 1], [0.255, 0.755, 0], [0.24, 0.88, 1], [0.1, 0.86, 0],
  ],
  plane: [
    [0.07, -0.08, 0], [0.27, -0.2, 1], [0.35, -0.07, 0], [0.68, -0.13, 1], [0.6, 0.07, 0], [0.86, 0.2, 1], [0.68, 0.28, 0],
    [0.78, 0.5, 1], [0.54, 0.46, 0], [0.35, 0.47, 0], [0.43, 0.66, 1], [0.27, 0.68, 0], [0.25, 0.85, 1], [0.1, 0.84, 0],
  ],
};
/** Where the main veins of the lobed leaves run to (right half), and how thick they are. */
const LOBES: Record<"maple" | "plane", readonly P[]> = {
  maple: [[0.84, 0.48], [0.49, -0.1]],
  plane: [[0.8, 0.24], [0.62, -0.12]],
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** A quadratic arc from `a` to `b` through control `c`, without `a` itself. */
function arc(a: P, c: P, b: P, n: number, out: P[]): void {
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    out.push([mix(mix(a[0], c[0], t), mix(c[0], b[0], t), t), mix(mix(a[1], c[1], t), mix(c[1], b[1], t), t)]);
  }
}

function lobedHalf(kind: "maple" | "plane", side: 1 | -1, rng: () => number, tip: P): P[] {
  const out: P[] = [];
  const wide = between(rng, 0.93, 1.08);
  const low = between(rng, 0.94, 1.08);
  let from: P = [0, 0];
  const points = [...HALF[kind].map(([x, y, sharp]) => {
    const j = sharp ? 0.035 : 0.022;
    return [(x * wide + between(rng, -j, j)) * side, y * low + between(rng, -j, j), sharp] as const;
  }), [tip[0], tip[1], 1 as const] as const];
  for (const [x, y] of points) {
    // Between a tooth and a notch the rim hangs inwards like a cord, towards the middle of the leaf.
    const mid: P = [(from[0] + x) / 2, (from[1] + y) / 2];
    const slack = Math.hypot(x - from[0], y - from[1]) * between(rng, 0.1, 0.24);
    const [cx, cy] = [-mid[0], 0.3 - mid[1]];
    const d = Math.hypot(cx, cy) || 1;
    arc(from, [mid[0] + (cx / d) * slack, mid[1] + (cy / d) * slack], [x, y], 5, out);
    from = [x, y];
  }
  return out;
}

function simpleHalf(kind: "beech" | "birch", side: 1 | -1, rng: () => number, tip: P): P[] {
  const out: P[] = [];
  const beech = kind === "beech";
  const wide = (beech ? 0.37 : 0.42) * between(rng, 0.9, 1.08);
  const teeth = beech ? 8 : 15;
  const phase = rng() * 0.6;
  const n = beech ? 72 : 90;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    // Beech: an egg with a short point. Birch: broad and low like a spade, long point.
    const body = beech ? Math.sin(Math.PI * t ** 0.86) ** 0.8 * (1 - 0.16 * t) : Math.sin(Math.PI * t ** 0.6) ** 1.05 * (1 - 0.28 * t) * (t < 0.12 ? 0.6 + t * 3.3 : 1);
    const tooth = beech ? 0.022 * Math.abs(Math.sin(Math.PI * (t * teeth + phase))) : 0.05 * (1 - ((t * teeth + phase) % 1)) * Math.min(1, t * 5) + 0.012 * (1 - ((t * teeth * 3) % 1));
    const x = wide * Math.max(0, body) * (1 + tooth * (beech ? 1 : 1.5)) + (beech ? 0.004 : 0.006) * (rng() - 0.5);
    out.push([x * side + tip[0] * t * t, t * tip[1] - (beech ? 0 : 0.05 * Math.sin(Math.PI * Math.min(1, t * 3)))]);
  }
  return out;
}

/** A vein from `a` towards `b` that sags to one side. */
function vein(a: P, b: P, bow: number, width: number, n = 10): Vein {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const points: P[] = [a];
  arc(a, [(a[0] + b[0]) / 2 - dy * bow, (a[1] + b[1]) / 2 + dx * bow], b, n, points);
  return { points, width };
}

/** Side veins of a main vein: pairs that leave it at an angle and bend towards its tip. */
function sideVeins(main: Vein, pairs: number, angle: number, reach: number, rng: () => number, from = 0.16): Vein[] {
  const out: Vein[] = [];
  const last = main.points.length - 1;
  for (let i = 0; i < pairs; i++) {
    for (const side of [-1, 1]) {
      const t = from + (0.97 - from) * ((i + (side > 0 ? 0.5 : 0) * 0.7 + between(rng, -0.1, 0.1)) / pairs);
      if (t <= 0.02 || t >= 1) continue;
      const k = Math.min(last - 1, Math.floor(t * last));
      const f = t * last - k;
      const [p, q] = [main.points[k], main.points[k + 1]];
      const at: P = [mix(p[0], q[0], f), mix(p[1], q[1], f)];
      const dir = Math.atan2(q[1] - p[1], q[0] - p[0]) + side * angle * between(rng, 0.88, 1.12);
      const len = reach * (1.05 - 0.72 * t) * between(rng, 0.85, 1.15);
      out.push(vein(at, [at[0] + Math.cos(dir) * len, at[1] + Math.sin(dir) * len], -side * 0.1, main.width * 0.4 * (1 - 0.45 * t), 6));
    }
  }
  return out;
}

export function leafShape(species: Species, rng: () => number): LeafShape {
  const tip: P = [between(rng, -0.07, 0.07), between(rng, 0.95, 1.04)];
  const lobed = species === "maple" || species === "plane";
  const half = (side: 1 | -1) => (lobed ? lobedHalf(species, side, rng, tip) : simpleHalf(species, side, rng, tip));
  const right = half(1);
  const left = half(-1);
  const rim: P[] = [[0, 0], ...right, ...(lobed ? [] : [tip]), ...left.reverse()];
  const veins: Vein[] = [];
  if (lobed) {
    const mid = vein([0, 0], [tip[0], tip[1] * 0.97], between(rng, -0.04, 0.04), 0.03, 14);
    veins.push(mid, ...sideVeins(mid, 5, 0.82, 0.42, rng, 0.3));
    for (const side of [1, -1]) {
      LOBES[species].forEach(([x, y], i) => {
        const v = vein([0, 0], [(x + between(rng, -0.03, 0.03)) * side, y + between(rng, -0.03, 0.03)], side * -0.05, i ? 0.019 : 0.026, 12);
        veins.push(v, ...sideVeins(v, i ? 3 : 5, 0.8, i ? 0.2 : 0.34, rng, 0.26));
      });
    }
  } else {
    const mid = vein([0, 0], [tip[0], tip[1] * 0.985], between(rng, -0.05, 0.05), 0.026, 16);
    veins.push(mid, ...sideVeins(mid, species === "beech" ? 8 : 6, species === "beech" ? 0.8 : 0.72, 0.62, rng, 0.05));
  }
  const holes: [number, number, number][] = [];
  const worn = rng();
  const bites = worn < 0.4 ? 0 : worn < 0.8 ? 1 : 3;
  for (let i = 0; i < bites; i++) {
    const [x, y] = rim[Math.floor(rng() * rim.length)];
    const inner = rng() < 0.45 ? between(rng, 0.4, 0.75) : 1.02;
    holes.push([x * inner, mix(0.35, y, inner), between(rng, 0.018, inner < 1 ? 0.045 : 0.09)]);
  }
  const lean = between(rng, -0.16, 0.16);
  const long = species === "maple" ? 0.52 : species === "plane" ? 0.4 : 0.24;
  const stalk = vein([0, 0.01], [lean, -long * between(rng, 0.8, 1.1)], between(rng, -0.2, 0.2), species === "beech" || species === "birch" ? 0.02 : 0.028, 9).points;
  return { species, rim, veins, stalk, holes };
}
