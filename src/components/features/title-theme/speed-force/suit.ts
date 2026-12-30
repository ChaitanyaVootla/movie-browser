/** The man in the still, in picture shares: the lines of his suit that carry the lightning, and his face, which never does. */
import type { Point } from "../kit";
import type { Guide } from "./bolt";

type Line = readonly (readonly [number, number])[];

/** Each starts at the bolt on his ear and follows an edge that the photograph already shows. */
export const SUIT_LINES: readonly Line[] = [
  // the back of the cowl, the neck, the shoulder, down the arm
  [[0.56, 0.22], [0.52, 0.25], [0.485, 0.295], [0.455, 0.335], [0.434, 0.376], [0.415, 0.392], [0.4, 0.43], [0.374, 0.49], [0.355, 0.535], [0.318, 0.595], [0.29, 0.64], [0.275, 0.69], [0.269, 0.74], [0.272, 0.79], [0.264, 0.87], [0.256, 0.95]],
  // under the ear to the collar and back along it
  [[0.592, 0.275], [0.582, 0.34], [0.57, 0.41], [0.565, 0.47], [0.558, 0.498], [0.535, 0.488], [0.51, 0.471], [0.488, 0.467], [0.465, 0.47], [0.435, 0.5], [0.4, 0.55], [0.36, 0.63]],
  // the collar, round the front shoulder, down the seam
  [[0.588, 0.275], [0.58, 0.35], [0.575, 0.43], [0.58, 0.503], [0.6, 0.53], [0.622, 0.562], [0.634, 0.605], [0.639, 0.66], [0.633, 0.72], [0.617, 0.775], [0.603, 0.8], [0.595, 0.88], [0.58, 0.98]],
  // off the shoulder on to the gold seam of his back
  [[0.4, 0.43], [0.374, 0.49], [0.355, 0.535], [0.35, 0.6], [0.357, 0.66], [0.336, 0.7], [0.318, 0.75], [0.306, 0.81], [0.301, 0.88], [0.3, 0.95]],
];

/** An ellipse over the face, layer px. */
export interface Face extends Point {
  rx: number;
  ry: number;
}
export const FACE = { u: 0.664, v: 0.385, ru: 0.052, rv: 0.145 };

const MARGIN = 1.18;

/** A line that would cross the face goes round it, the shorter way: each stretch inside is swapped for an arc of the ellipse. */
export function detour<T>(line: readonly T[], at: (p: T) => Point, moved: (p: T, x: number, y: number) => T, f: Face, margin = MARGIN): T[] {
  const inside = (p: T) => {
    const q = at(p);
    return Math.hypot((q.x - f.x) / f.rx, (q.y - f.y) / f.ry) < margin;
  };
  const angle = (p: T) => Math.atan2((at(p).y - f.y) / f.ry, (at(p).x - f.x) / f.rx);
  const out: T[] = [];
  for (let i = 0; i < line.length; i++) {
    if (!inside(line[i])) {
      out.push(line[i]);
      continue;
    }
    const first = i;
    while (i + 1 < line.length && inside(line[i + 1])) i++;
    const a = angle(line[Math.max(0, first - 1)]);
    let turn = angle(line[Math.min(line.length - 1, i + 1)]) - a;
    if (turn > Math.PI) turn -= Math.PI * 2;
    if (turn < -Math.PI) turn += Math.PI * 2;
    const n = Math.max(3, Math.ceil(Math.abs(turn) / 0.18));
    for (let j = 0; j <= n; j++) {
      const c = a + (turn * j) / n;
      out.push(moved(line[Math.round(first + ((i - first) * j) / n)], f.x + Math.cos(c) * f.rx * margin, f.y + Math.sin(c) * f.ry * margin));
    }
  }
  return out;
}
/** The same for a lightning guide (x, y, depth triples). */
export function aroundFace(g: Guide, f: Face): Guide {
  const points: [number, number, number][] = [];
  // A guide of three points can jump clean over the face: look closer.
  for (let i = 0; i < g.length; i += 3) {
    if (i && g.length < 24) for (let t = 0.125; t < 1; t += 0.125) points.push([g[i - 3] + (g[i] - g[i - 3]) * t, g[i - 2] + (g[i + 1] - g[i - 2]) * t, g[i - 1]]);
    points.push([g[i], g[i + 1], g[i + 2]]);
  }
  return detour(points, ([x, y]) => ({ x, y }), ([, , d], x, y): [number, number, number] => [x, y, d], f).flat();
}
export function clearOfFace(x: number, y: number, f: Face, margin = MARGIN): [number, number] {
  const [dx, dy] = [(x - f.x) / f.rx, (y - f.y) / f.ry];
  const r = Math.hypot(dx, dy);
  if (r >= margin) return [x, y];
  // The way out is up and back over the cowl when he is hit dead centre.
  const [ux, uy] = r > 0.05 ? [dx / r, dy / r] : [-0.6, -0.8];
  return [f.x + ux * f.rx * margin, f.y + uy * f.ry * margin];
}
