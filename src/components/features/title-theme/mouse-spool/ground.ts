/** What the mouse runs on: the tops of the letters. World space: x right, y up, z towards us, px. Pure. */
import { clamp, type Rect } from "../kit";

export type Island = readonly [from: number, to: number];
export interface Floor {
  /** The stretch it keeps to: no wall and nothing too low in it. */
  left: number;
  right: number;
  /** The letters go from z = 0 back to here. */
  back: number;
  /** Middle of the floor, front to back. */
  mid: number;
  base: number;
  /** What the body follows: gaps bridged, steps rounded. */
  body: (x: number) => number;
  /** Where a foot meant for `x` finds hold. `way` (1 or -1) = much rather that way. */
  hold: (x: number, way?: number) => readonly [x: number, y: number];
  /** Height of what is under a point, for things that lie or hang. */
  under: (x: number, y: number, z: number) => number;
  /** Something inside a letter comes out of it, at its face or behind it: the new z. */
  beside: (x: number, y: number, z: number) => number;
  middle: (z: number) => number;
  /** The stretches between gaps too wide for a step, left to right. */
  islands: readonly Island[];
  islandAt: (x: number) => number;
}

const slide = (a: Float32Array, r: number, pick: (p: number, q: number) => number): Float32Array =>
  a.map((_, i) => {
    let best = a[i];
    for (let k = Math.max(0, i - r); k <= Math.min(a.length - 1, i + r); k++) best = pick(best, a[k]);
    return best;
  });
const smooth = (a: Float32Array, r: number): Float32Array =>
  a.map((_, i) => {
    let [sum, w] = [0, 0];
    for (let k = -r * 2; k <= r * 2; k++) {
      const g = Math.exp((-k * k) / (r * r));
      sum += a[clamp(i + k, 0, a.length - 1)] * g;
      w += g;
    }
    return sum / w;
  });

/** `tops` as the kit reads them: px down from the top of the ink, Infinity where there is no letter. `u` = px per unit of the mouse. */
export function letterFloor(ink: Rect, tops: Float32Array, u: number, depth: number): Floor {
  const n = tops.length;
  const scale = ink.width / n;
  const low = -(ink.top + ink.height);
  const raw = Float32Array.from(tops, (t) => (Number.isFinite(t) ? -(ink.top + t * scale) : low));
  const px = (d: number) => Math.max(1, Math.round((d * u) / scale));
  const xOf = (i: number) => ink.left + (i + 0.5) * scale;
  const bridged = slide(slide(raw, px(19), Math.max), px(19), Math.min);
  const belly = smooth(bridged, px(7));
  const read = (a: Float32Array, x: number): number => {
    const f = clamp((x - ink.left) / scale - 0.5, 0, n - 1);
    const i = Math.min(n - 2, Math.floor(f));
    return a[i] + (a[i + 1] - a[i]) * (f - i);
  };
  const good = Array.from(raw, (h, i) => bridged[i] - h < 3.4 * u);
  // Its stretch: the longest one without a wall.
  let [from, to] = [0, n - 1];
  let start = 0;
  let best = 0;
  for (let i = 1; i <= n; i++) {
    const step = i === n || Math.abs(bridged[i] - bridged[Math.max(start, i - px(2))]) > 11 * u || bridged[i] < low + 12 * u;
    if (!step) continue;
    if (i - start > best) [best, from, to] = [i - start, start, i - 1];
    start = i;
  }
  // Beside higher letters it leaves room for its hindquarters: it does not sit in front of them.
  const wall = (i: number, at: number) => i > 0 && i < n - 1 && bridged[at] > bridged[i] + 8 * u;
  if (wall(from, Math.max(0, from - px(4)))) from = Math.min(to, from + px(17));
  if (wall(to, Math.min(n - 1, to + px(4)))) to = Math.max(from, to - px(17));
  while (from < to && !good[from]) from++;
  while (to > from && !good[to]) to--;
  const islands: [number, number][] = [];
  let shore = from;
  for (let i = from; i <= to; i++) {
    if (good[i]) continue;
    const a = i;
    while (i < to && !good[i]) i++;
    if (i - a <= px(12)) continue;
    islands.push([xOf(shore), xOf(a - 1)]);
    shore = i;
  }
  islands.push([xOf(shore), xOf(to)]);
  const high = (x: number): number => {
    const i = clamp(Math.floor((x - ink.left) / scale), 0, n - 1);
    return Math.max(raw[i], bridged[i] - 4 * u);
  };
  const [near, far, wide] = [-2.6 * u, -depth + 2.6 * u, px(26)];
  return {
    left: xOf(from), right: xOf(to), back: -depth, mid: -depth / 2, base: low, islands,
    islandAt: (x) => islands.reduce((b, [p, q], i) => (Math.max(p - x, x - q) < Math.max(islands[b][0] - x, x - islands[b][1]) ? i : b), 0),
    body: (x) => read(belly, x),
    hold: (x, way = 0) => {
      const i = clamp(Math.round((x - ink.left) / scale - 0.5), 0, n - 1);
      let [found, cost] = [-1, Infinity];
      for (let d = -wide; d <= wide; d++) {
        const k = i + d;
        const c = Math.abs(d) * (way && Math.sign(d) === -way ? 3 : 1);
        if (c < cost && k >= from && k <= to && good[k]) [found, cost] = [k, c];
      }
      return found < 0 ? [x, bridged[i]] : [found === i ? clamp(x, xOf(0), xOf(n - 1)) : xOf(found), raw[found]];
    },
    under: (x, y, z) => {
      if (z > 0 || z < -depth || x < ink.left || x > ink.left + ink.width) return -1e5;
      const h = high(x);
      // Beside a letter and lower than its top it hangs; it is not lifted onto it.
      return y > h - 3.2 * u ? h : -1e5;
    },
    beside: (x, y, z) => (z > 0 || z < -depth || x < ink.left || x > ink.left + ink.width || y < low || y > high(x) - 3 * u ? z : z + clamp((z > -depth * 0.6 ? 0.6 * u : -depth - 0.6 * u) - z, -0.9 * u, 0.9 * u)),
    middle: (z) => clamp(z, far, near),
  };
}
