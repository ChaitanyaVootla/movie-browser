/** What the Niffler walks on: the tops of the letters, or the wet road. World: y up, px. Pure. */
import { clamp, type Rect } from "../kit";

export interface Ground {
  left: number;
  right: number;
  /** What his belly follows, gaps bridged. */
  body: (x: number) => number;
  /** Where a foot meant for `x` finds hold. */
  foot: (x: number) => readonly [x: number, y: number];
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

/** `tops` as the kit reads them: px down from the top of the ink, Infinity where there is no letter. */
export function letterGround(ink: Rect, tops: Float32Array, size: number): Ground {
  const n = tops.length;
  const scale = ink.width / n;
  const low = -(ink.top + ink.height);
  const raw = Float32Array.from(tops, (t) => (Number.isFinite(t) ? -(ink.top + t * scale) : low));
  const px = (d: number) => Math.max(1, Math.round((d * size) / scale));
  // Gaps he can stride over count as floor.
  const bridged = slide(slide(raw, px(12), Math.max), px(12), Math.min);
  const belly = smooth(bridged, px(5));
  const at = (x: number) => clamp((x - ink.left) / scale, 0, n - 1);
  const [grip, wide] = [px(12), px(14)];
  return {
    left: ink.left,
    right: ink.left + ink.width,
    body: (x) => {
      const f = at(x);
      const i = Math.min(n - 2, Math.floor(f));
      return belly[i] + (belly[i + 1] - belly[i]) * (f - i);
    },
    foot: (x) => {
      const i = Math.round(at(x));
      for (let d = 0; d <= wide; d++)
        for (const k of [i + d, i - d]) if (raw[k] !== undefined && bridged[i] - raw[k] < grip) return [d ? ink.left + k * scale : clamp(x, ink.left, ink.left + ink.width), raw[k]];
      return [x, bridged[i]];
    },
  };
}
export const roadGround = (y: number): Ground => ({ left: -1e4, right: 1e4, body: () => y, foot: (x) => [x, y] });
