/** Line drawings of solids: where planes cut a shape given as a distance function, as an anatomist would section it. */
export type V3 = readonly [number, number, number];
export type Solid = (x: number, y: number, z: number) => number;
/** One drawn line: its points, how heavy it is, and when the pen is on it (shares of the whole drawing). */
export interface Line {
  points: V3[];
  /** Outward normals, one a point; none for lines that hang in the air. */
  normals?: V3[];
  weight: number;
  from: number;
  to: number;
  /** Does not turn with the organ (measures). */
  flat?: boolean;
}

export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const normalOf = (f: Solid, [x, y, z]: V3): V3 => {
  const e = 0.012;
  return unit([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]);
};

export function ellipsoid(c: V3, r: V3): Solid {
  return (x, y, z) => {
    const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2];
    const k0 = Math.hypot(a, b, d), k1 = Math.hypot(a / r[0], b / r[1], d / r[2]);
    return k1 < 1e-6 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
  };
}
/** A tube from a to b, thick ra at a and rb at b. */
export function tube(a: V3, b: V3, ra: number, rb = ra): Solid {
  const d = add(b, a, -1), l2 = dot(d, d);
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const h = Math.max(0, Math.min(1, (px * d[0] + py * d[1] + pz * d[2]) / l2));
    return Math.hypot(px - d[0] * h, py - d[1] * h, pz - d[2] * h) - (ra + (rb - ra) * h);
  };
}
/** All of them as one body, their joints rounded by `k`. */
export function blend(parts: Solid[], k: number): Solid {
  return (x, y, z) => {
    let d = 9;
    for (const p of parts) {
      const e = p(x, y, z), h = Math.max(k - Math.abs(d - e), 0) / k;
      d = Math.min(d, e) - h * h * k * 0.25;
    }
    return d;
  };
}

/** Closed or open lines where the plane through `o` (spanned by u, v, reaching `half`) cuts the solid. */
export function section(f: Solid, o: V3, u: V3, v: V3, half: number, n: number): V3[][] {
  const at = (i: number, j: number): V3 => add(add(o, u, (i / n - 0.5) * 2 * half), v, (j / n - 0.5) * 2 * half);
  const d = new Float32Array((n + 1) * (n + 1));
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) d[j * (n + 1) + i] = f(...at(i, j));
  const val = (i: number, j: number) => d[j * (n + 1) + i];
  // An edge of the grid: 2 per node, one along u and one along v.
  const place = (e: number): V3 => {
    const k = e >> 1, i = k % (n + 1), j = Math.floor(k / (n + 1)), a = val(i, j), b = e & 1 ? val(i, j + 1) : val(i + 1, j), t = a / (a - b);
    return e & 1 ? at(i, j + t) : at(i + t, j);
  };
  const links = new Map<number, number[]>();
  const link = (a: number, b: number) => {
    for (const [p, q] of [[a, b], [b, a]]) {
      const l = links.get(p);
      if (l) l.push(q);
      else links.set(p, [q]);
    }
  };
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * (n + 1) + i, hit: number[] = [];
      if (val(i, j) < 0 !== val(i + 1, j) < 0) hit.push(k * 2);
      if (val(i + 1, j) < 0 !== val(i + 1, j + 1) < 0) hit.push((k + 1) * 2 + 1);
      if (val(i, j + 1) < 0 !== val(i + 1, j + 1) < 0) hit.push((k + n + 1) * 2);
      if (val(i, j) < 0 !== val(i, j + 1) < 0) hit.push(k * 2 + 1);
      for (let h = 0; h + 1 < hit.length; h += 2) link(hit[h], hit[h + 1]);
    }
  const lines: V3[][] = [], seen = new Set<number>();
  const walk = (start: number) => {
    const line: V3[] = [];
    let e: number | undefined = start;
    while (e !== undefined && !seen.has(e)) {
      seen.add(e);
      line.push(place(e));
      e = links.get(e)?.find((q) => !seen.has(q));
    }
    if (links.get(start)?.length === 2 && line.length > 2) line.push(line[0]);
    if (line.length > 3) lines.push(line);
  };
  for (const [e, l] of links) if (l.length === 1) walk(e);
  for (const e of links.keys()) walk(e);
  return lines;
}

/** Lays a flat drawing (x, y) onto the near side of the solid; points that miss it are left out. */
export function drape(f: Solid, path: readonly (readonly [number, number])[], from: 1 | -1 = 1, lift = 0.012): V3[] {
  const out: V3[] = [];
  for (const [x, y] of path) {
    let z = 1.2;
    for (let i = 0; i < 60 && z > -1.2; i++) {
      const d = f(x, y, z * from);
      if (d < 0.003) break;
      z -= Math.max(d * 0.8, 0.004);
    }
    if (z > -1.1) out.push([x, y, z * from + lift * from]);
  }
  return out;
}
/** Points along a smooth curve through the given ones. */
export function curve<T extends readonly number[]>(knots: readonly T[], per = 8): T[] {
  const out: number[][] = [];
  for (let i = 0; i + 1 < knots.length; i++) {
    const p0 = knots[Math.max(0, i - 1)], p1 = knots[i], p2 = knots[i + 1], p3 = knots[Math.min(knots.length - 1, i + 2)];
    for (let s = 0; s < per; s++) {
      const t = s / per;
      out.push(p1.map((_, k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t)));
    }
  }
  out.push([...knots[knots.length - 1]]);
  return out as unknown as T[];
}
