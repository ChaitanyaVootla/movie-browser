/** Where our own stalks stand. They start inside the photograph's field, a few, at every depth, and take over where the picture ends. Pure, seeded. */
import { between, clamp, smoothstep, type Rng } from "../kit";
import { earAt, ridge, SIZE } from "./outline";

/** Floats per stalk: root x, root y, length, seed | lean, droop, break, look | tone, give, blur, cover. */
export const STALK = 12;
/** A stalk's drawn length in ears. */
export const STEM = 2.3;
/** How many stand right in front. */
const NEAREST = 34;
/** The looks in the painted sheet: six ears, a dry leaf, a thin weed. */
export const EARS = 6;
export const LEAF = 6;
export const WEED = 7;

export interface Ground {
  x0: number;
  x1: number;
  yBot: number;
  drop: number;
}

/** How thick our stalks stand at (x, d below the ridge), 0..1: full past the picture's edge, thinning into the picture, a few near ones further on. */
export function thickness(x: number, d: number, yBot: number): number {
  const near = smoothstep(90, 240, d);
  const past = d + ridge(x) > 735 ? 1 : 0;
  const into = 1 - smoothstep(-40, 560 + 180 * near, x);
  return clamp(Math.max(into * (0.45 + 0.55 * (1 - smoothstep(-160, 160, x))), past * (yBot > 760 ? 0.9 : 0.3), near * 0.1), 0, 1);
}

export function plant(g: Ground, density: number, rng: Rng, most = 3400): Float32Array {
  const rows: number[][] = [];
  const deep = g.yBot - ridge(0, 0) + 46;
  // Even cover on the screen: many small ears far off, few large ones close by.
  const inv = (d: number) => 1 / earAt(d);
  const [a, b] = [inv(0), inv(deep)];
  const width = g.x1 - g.x0 + 60;
  const cover = 2.7 * density;
  const n = Math.min(most * 3, Math.round((cover * width * 4 * (a - b)) / 0.34));
  for (let i = 0; i < n && rows.length < most; i++) {
    const d = (1 / (a - rng() * (a - b)) - 13) / 0.25;
    const x = g.x0 - 30 + rng() * width;
    // Clumps, as wheat grows: thick here, thin there.
    const clump = 0.62 + 0.5 * Math.sin(x * 0.031 + d * 0.05) * Math.sin(x * 0.0113 - d * 0.021 + 2);
    if (rng() > thickness(x, d, g.yBot) * clump) continue;
    const top = ridge(x, g.drop) + d;
    // Nothing of ours rises in front of him.
    const s = earAt(d);
    if (x > 760 - s && x < 1110 + s && top < 585) continue;
    const pick = rng();
    const look = pick < 0.1 ? LEAF : pick < 0.135 ? WEED : Math.floor(rng() * EARS);
    const tall = rng() < 0.09 ? between(rng, 1.12, 1.32) : between(rng, 0.82, 1.08);
    const length = STEM * s * tall;
    const broken = look < LEAF && rng() < 0.045;
    // The still's own ears lean a little to the left at their tips.
    const lean = between(rng, -0.2, 0.13);
    rows.push([
      x - lean * length * 0.95, top + s * (STEM * 0.98), length, rng(),
      lean, (rng() < 0.72 ? -1 : 1) * (rng() < 0.3 ? between(rng, 0.5, 1.25) : between(rng, 0.08, 0.5)), broken ? between(rng, 0.45, 0.62) : 0, look,
      between(rng, 0, 1), between(rng, 0.72, 1.22), between(rng, -0.3, 0.3) + 1.5 * smoothstep(205, 330, d), between(rng, 0.8, 1),
      d,
    ]);
  }
  // The nearest ones, large and a little out of focus, stand up into the picture in loose groups, never in a row.
  const near = Math.round(NEAREST * density);
  let group = between(rng, g.x0 * 0.7, 200);
  for (let i = 0; i < near; i++) {
    if (rng() < 0.42) group = between(rng, Math.max(g.x0, -420), 690);
    const x = group + between(rng, -58, 58);
    if (x > 735) continue;
    const s = between(rng, 74, 122);
    const tip = Math.min(g.yBot - 20, SIZE.height) - between(rng, 0.62, 1.5) * s - 26;
    const lean = between(rng, -0.2, 0.12);
    rows.push([
      x - lean * STEM * s * 0.95, tip + s * STEM * 0.98, STEM * s, rng(),
      lean, (rng() < 0.75 ? -1 : 1) * between(rng, 0.15, 0.95), 0, rng() < 0.12 ? LEAF : Math.floor(rng() * EARS),
      between(rng, 0.45, 1), between(rng, 0.8, 1.15), between(rng, -0.3, 0.45), between(rng, 0.78, 1),
      400 + s,
    ]);
  }
  rows.sort((p, q) => p[12] - q[12]);
  const out = new Float32Array(rows.length * STALK);
  rows.forEach((r, i) => out.set(r.slice(0, STALK), i * STALK));
  return out;
}
