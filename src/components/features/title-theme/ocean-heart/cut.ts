/**
 * The heart's cut, as flat facets. A heart is not convex, but half of one is, so
 * everything lives in the right half (x >= 0) and the shader folds light at x = 0.
 * Units: the stone is about 1.9 wide and 1.75 high, front = +z, girdle at z = 0.
 */
export type V2 = readonly [number, number];
/** nx, ny, nz, d: inside when dot(n, p) < d. */
export type Facet = readonly [number, number, number, number];

/** Right half of the outline from the tip up to the cleft, counter-clockwise. */
export const OUTLINE: readonly V2[] = [
  [0, -1.02], [0.4, -0.66], [0.71, -0.28], [0.91, 0.12], [0.945, 0.43], [0.83, 0.67], [0.59, 0.79], [0.34, 0.765], [0.13, 0.65], [0, 0.49],
];
export const TABLE_Z = 0.27;
/** Where the back facets meet. */
export const CULET: readonly [number, number, number] = [0, 0.02, -0.72];

const norm = (x: number, y: number): V2 => {
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
};
export function edgeNormals(o: readonly V2[] = OUTLINE): V2[] {
  return o.slice(1).map((b, i) => norm(b[1] - o[i][1], -(b[0] - o[i][0])));
}

/** A plane through a girdle point leaning in towards the front (dir 1) or the back (-1) at `angle` from the girdle plane. */
function lean(n: V2, p: V2, angle: number, dir: 1 | -1): Facet {
  const s = Math.sin(angle);
  return [n[0] * s, n[1] * s, dir * Math.cos(angle), (n[0] * p[0] + n[1] * p[1]) * s];
}
const angleTo = (n: V2, p: V2, k: number): number => Math.atan(k * (-CULET[2] / Math.max(0.12, n[0] * (p[0] - CULET[0]) + n[1] * (p[1] - CULET[1]))));

export function cutFacets(): Facet[] {
  const edges = edgeNormals();
  const out: Facet[] = [[0, 0, 1, TABLE_Z]];
  const deg = Math.PI / 180;
  edges.forEach((n, i) => {
    const mid: V2 = [(OUTLINE[i][0] + OUTLINE[i + 1][0]) / 2, (OUTLINE[i][1] + OUTLINE[i + 1][1]) / 2];
    // Uneven by a degree or two: cut by hand, long ago.
    const by = ((i * 7) % 5) - 2;
    out.push(lean(n, mid, (47 + by * 0.8) * deg, 1));
    out.push(lean(n, mid, angleTo(n, mid, 1.14 + by * 0.012), -1));
    // The star facet: shallow, bites the table's edge.
    const star = (21 + by * 0.6) * deg;
    const reach = (TABLE_Z * 0.6) / Math.tan(47 * deg) + (TABLE_Z * 0.4) / Math.tan(21 * deg);
    out.push([n[0] * Math.sin(star), n[1] * Math.sin(star), Math.cos(star), Math.sin(star) * (n[0] * mid[0] + n[1] * mid[1] - reach) + Math.cos(star) * TABLE_Z]);
  });
  // Mains: at the corners between two edges. The tip's is shared by both halves.
  for (let i = 0; i < edges.length; i++) {
    const n = i === 0 ? ([0, -1] as V2) : norm(edges[i - 1][0] + edges[i][0], edges[i - 1][1] + edges[i][1]);
    out.push(lean(n, OUTLINE[i], 35 * deg, 1));
    out.push(lean(n, OUTLINE[i], angleTo(n, OUTLINE[i], 1), -1));
  }
  return out;
}

export interface RingStone {
  x: number;
  y: number;
  r: number;
}
/** Small round stones set side by side along the outline (right half; those at x = 0 are shared), `r` their radius, `gap` from the stone's edge. */
export function ringStones(r = 0.093, gap = 0.035): RingStone[] {
  const e = edgeNormals();
  const off = r + gap;
  // The offset outline, rounded at the corners.
  const path: V2[] = [[0, OUTLINE[0][1] - off * 1.32]];
  OUTLINE.forEach((p, i) => {
    if (i === 0 || i === OUTLINE.length - 1) return;
    const n = norm(e[i - 1][0] + e[i][0], e[i - 1][1] + e[i][1]);
    path.push([p[0] + n[0] * off * 1.01, p[1] + n[1] * off * 1.01]);
  });
  path.push([0, OUTLINE[OUTLINE.length - 1][1] + off * 1.45]);
  const len = path.slice(1).map((b, i) => Math.hypot(b[0] - path[i][0], b[1] - path[i][1]));
  const total = len.reduce((a, b) => a + b, 0);
  const n = Math.round(total / (r * 2.16));
  const out: RingStone[] = [];
  for (let k = 0; k <= n; k++) {
    let s = (k / n) * total;
    let i = 0;
    while (i < len.length - 1 && s > len[i]) s -= len[i++];
    const t = Math.min(1, s / len[i]);
    out.push({ x: path[i][0] + (path[i + 1][0] - path[i][0]) * t, y: path[i][1] + (path[i + 1][1] - path[i][1]) * t, r: r * (k === 0 ? 1.12 : 1) });
  }
  return out;
}

const f = (v: number): string => {
  const s = v.toFixed(4);
  return s.includes(".") ? s : `${s}.`;
};
/** The two tables as GLSL constants. */
export function cutGlsl(): string {
  const cut = cutFacets();
  const ring = ringStones();
  return `const int CUTS=${cut.length};const vec4 CUT[${cut.length}]=vec4[](${cut.map((c) => `vec4(${c.map(f).join(",")})`).join(",")});
const int STONES=${ring.length};const vec3 RING[${ring.length}]=vec3[](${ring.map((s) => `vec3(${f(s.x)},${f(s.y)},${f(s.r)})`).join(",")});`;
}
