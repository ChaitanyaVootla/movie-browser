/**
 * Pure: how the ground is split into columns. Cooling lava cracks like this: every point belongs to the
 * nearest centre, some centres pull harder than others, and so five, six and seven sides come about by
 * themselves, no two columns alike, and all of them fit.
 */
import type { Rng } from "../kit";

export const MOST_SIDES = 8;

export interface Cell {
  x: number;
  z: number;
  /** Its corners, in order; side `k` runs from corner `k` to the next. */
  corners: [number, number][];
  /** The column on the other side of side `k`, -1 for none. */
  beside: number[];
}

/** Centres on a loose honeycomb over z0..z1; `across` says from where to where a row is needed. */
export function centresOf(rng: Rng, size: number, z0: number, z1: number, across: (z: number) => [number, number]): { x: number; z: number; pull: number }[] {
  const out: { x: number; z: number; pull: number }[] = [];
  const row = size * 0.866;
  for (let j = 0; z0 + j * row <= z1; j++) {
    const z = z0 + j * row;
    const [a, b] = across(z);
    const from = Math.floor(a / size);
    for (let i = from; i * size <= b; i++) {
      out.push({
        x: (i + (j % 2) * 0.5 + (rng() - 0.5) * 0.52) * size,
        z: z + (rng() - 0.5) * 0.46 * size,
        pull: (rng() - 0.5) * 0.3 * size * size,
      });
    }
  }
  return out;
}

/** The columns round those centres. `gap` is the open crack on each side of a column. */
export function* cellsOf(centres: readonly { x: number; z: number; pull: number }[], size: number, gap: number): Generator<void, Cell[], void> {
  const grid = new Map<number, number[]>();
  const key = (x: number, z: number) => Math.floor(x / size) * 4096 + Math.floor(z / size);
  centres.forEach((c, i) => {
    const k = key(c.x, c.z);
    const had = grid.get(k);
    if (had) had.push(i);
    else grid.set(k, [i]);
  });
  const out: Cell[] = [];
  for (let i = 0; i < centres.length; i++) {
    const c = centres[i];
    const r = size * 1.1;
    let corners: [number, number][] = [[c.x - r, c.z - r], [c.x + r, c.z - r], [c.x + r, c.z + r], [c.x - r, c.z + r]];
    let beside = [-1, -1, -1, -1];
    for (let a = -2; a <= 2; a++) {
      for (let b = -2; b <= 2; b++) {
        for (const j of grid.get(key(c.x + a * size, c.z + b * size)) ?? []) {
          if (j === i) continue;
          const o = centres[j];
          const [nx, nz] = [o.x - c.x, o.z - c.z];
          // Points nearer to this centre than to the other, each by its own measure.
          const most = (o.x * o.x + o.z * o.z - o.pull - (c.x * c.x + c.z * c.z - c.pull)) / 2;
          const side = corners.map(([x, z]) => x * nx + z * nz - most);
          if (side.every((s) => s <= 0)) continue;
          const [next, ids]: [[number, number][], number[]] = [[], []];
          for (let k = 0; k < corners.length; k++) {
            const m = (k + 1) % corners.length;
            const [p, q, s, t] = [corners[k], corners[m], side[k], side[m]];
            if (s <= 0) {
              next.push(p);
              ids.push(beside[k]);
            }
            if (s <= 0 !== t <= 0) {
              const f = s / (s - t);
              next.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]);
              // Going out, the new side begins here; coming in, the old one goes on.
              ids.push(s <= 0 ? j : beside[k]);
            }
          }
          [corners, beside] = [next, ids];
          if (corners.length < 3) break;
        }
      }
    }
    if (corners.length >= 3) out.push(trimmed(corners, beside, size, gap));
    else out.push({ x: c.x, z: c.z, corners: [], beside: [] });
    if (i % 24 === 23) yield;
  }
  return out;
}

/** Without sides too short to see, never more than eight, drawn in by the gap. */
function trimmed(corners: [number, number][], beside: number[], size: number, gap: number): Cell {
  const [p, ids] = [corners.slice(), beside.slice()];
  for (;;) {
    let short = 0;
    let least = Infinity;
    for (let k = 0; k < p.length; k++) {
      const q = p[(k + 1) % p.length];
      const d = Math.hypot(q[0] - p[k][0], q[1] - p[k][1]);
      if (d < least) [short, least] = [k, d];
    }
    if (p.length <= 4 || (least > size * 0.13 && p.length <= MOST_SIDES)) break;
    const m = (short + 1) % p.length;
    p[m] = [(p[short][0] + p[m][0]) / 2, (p[short][1] + p[m][1]) / 2];
    p.splice(short, 1);
    ids.splice(short, 1);
  }
  const x = p.reduce((s, q) => s + q[0], 0) / p.length;
  const z = p.reduce((s, q) => s + q[1], 0) / p.length;
  // How far the sides are from the middle, so that the gap is the same all round.
  const drawn = p.map(([a, b]): [number, number] => {
    const d = Math.hypot(a - x, b - z) || 1;
    const f = Math.max(0.5, 1 - (gap * 1.15) / d);
    return [x + (a - x) * f, z + (b - z) * f];
  });
  return { x, z, corners: drawn, beside: ids };
}
