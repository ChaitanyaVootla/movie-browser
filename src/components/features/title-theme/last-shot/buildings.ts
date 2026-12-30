/**
 * What stands outside the glass and how each one comes down. Pixels of the full-size picture.
 * Quads run top-left, top-right, bottom-right, bottom-left; every tower leans the way the lens saw it.
 */
import type { Pt } from "./outline";

export interface Face {
  quad: readonly [Pt, Pt, Pt, Pt];
  cols: number;
  rows: number;
}

export interface Building {
  id: "left" | "right" | "hotel" | "far-a" | "far-b" | "far-c";
  faces: readonly Face[];
  /** Where its foot stands (y); the building is swallowed there. */
  ground: number;
  /** When it lets go (s after the first charge) and how fast it gains (px/s2). */
  at: number;
  pull: number;
  /** The side that lets go first: -1 left, 1 right. */
  first: -1 | 1;
  /** What the clean plate replaces (x, y, width, height), with the glow of its fires. */
  footprint: readonly [number, number, number, number];
  /** 1 for the two towers; how much dust and light a smaller one makes. */
  mass: number;
}

export const LEFT: Building = {
  id: "left",
  faces: [{ quad: [[574, 349], [920, 377], [884, 930], [559, 930]], cols: 8, rows: 30 }],
  ground: 928,
  at: 0.7,
  pull: 350,
  first: -1,
  footprint: [536, 326, 400, 606],
  mass: 1,
};

export const RIGHT: Building = {
  id: "right",
  faces: [
    { quad: [[974, 334], [1222, 299], [1216, 926], [979, 926]], cols: 6, rows: 30 },
    { quad: [[1222, 299], [1355, 342], [1353, 926], [1216, 926]], cols: 4, rows: 30 },
  ],
  ground: 926,
  at: 0.72,
  pull: 350,
  first: 1,
  footprint: [940, 280, 440, 652],
  mass: 1.1,
};

export const HOTEL: Building = {
  id: "hotel",
  faces: [{ quad: [[1819, 916], [2088, 914], [2085, 1034], [1819, 1026]], cols: 10, rows: 6 }],
  ground: 1032,
  at: 0.45,
  pull: 170,
  first: 1,
  footprint: [1806, 898, 298, 146],
  mass: 0.5,
};

export const FAR_A: Building = {
  id: "far-a",
  faces: [{ quad: [[1764, 654], [1812, 654], [1812, 772], [1764, 772]], cols: 5, rows: 11 }],
  ground: 772,
  at: 0.35,
  pull: 150,
  first: -1,
  footprint: [1754, 640, 70, 138],
  mass: 0.28,
};

export const FAR_B: Building = {
  id: "far-b",
  faces: [{ quad: [[1914, 640], [1974, 640], [1974, 786], [1914, 786]], cols: 6, rows: 13 }],
  ground: 786,
  at: 0.35,
  pull: 165,
  first: 1,
  footprint: [1904, 626, 80, 166],
  mass: 0.3,
};

export const FAR_C: Building = {
  id: "far-c",
  faces: [{ quad: [[2060, 768], [2150, 764], [2150, 906], [2060, 906]], cols: 8, rows: 12 }],
  ground: 906,
  at: 0.4,
  pull: 160,
  first: -1,
  footprint: [2050, 750, 112, 162],
  mass: 0.36,
};

export const BUILDINGS: readonly Building[] = [LEFT, RIGHT, HOTEL, FAR_A, FAR_B, FAR_C];

/** The building under a point of the picture: a hit counts `slack` px around it, the nearest one wins; -1 = none. */
export function buildingAt(x: number, y: number, slack: number, stands: (i: number) => boolean): number {
  let best = -1;
  let near = slack;
  BUILDINGS.forEach((b, i) => {
    if (!stands(i)) return;
    for (const { quad: q } of b.faces) {
      const dx = Math.max(Math.min(q[0][0], q[3][0]) - x, x - Math.max(q[1][0], q[2][0]), 0);
      const dy = Math.max(Math.min(q[0][1], q[1][1]) - y, y - Math.max(q[2][1], q[3][1]), 0);
      const d = Math.hypot(dx, dy);
      if (d < near || (d === 0 && best < 0)) {
        near = d;
        best = i;
      }
    }
  });
  return best;
}

/** Floors on fire: base line from (x0, y0) to (x1, y1), flame height, strength, and the building that carries it. */
export interface Band {
  line: readonly [number, number, number, number];
  height: number;
  heat: number;
  of: number;
}

export const BANDS: readonly Band[] = [
  { line: [582, 581, 908, 583], height: 44, heat: 1, of: 0 },
  { line: [566, 842, 892, 846], height: 24, heat: 0.62, of: 0 },
  { line: [960, 566, 1222, 554], height: 46, heat: 1.15, of: 1 },
  { line: [1222, 554, 1352, 562], height: 46, heat: 1.15, of: 1 },
  { line: [1204, 748, 1334, 752], height: 72, heat: 1.05, of: 1 },
  { line: [1236, 856, 1294, 860], height: 80, heat: 0.8, of: 1 },
];

/**
 * Fires painted into the still, replaced by the same tower's own floors so live fire can burn there:
 * rectangle x, y, w, h and how far away the clean floors are (dx, dy).
 */
export const FIRE_PATCHES: readonly (readonly [number, number, number, number, number, number])[] = [
  [578, 500, 342, 92, 2, -88],
  [556, 814, 350, 36, 1, -42],
  [944, 500, 424, 78, 0, -80],
  [1190, 668, 150, 104, 0, -98],
  [1228, 764, 80, 102, 0, -130],
];
