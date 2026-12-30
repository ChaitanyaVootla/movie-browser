/** Corn rows: where the field lies and where every stalk stands. Pure. */
import { clamp, lerp, smoothstep } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";
import type { SurfaceScene } from "../kit/surface/measure";

export const PICTURE = "kFPa1QkBUil8tUZGy14hTtHKfbo";

/** Her hair, hand and jumper, then the farmer and the children, in shares of the still. */
export const PEOPLE: readonly (readonly [number, number])[] = [
  [0.578, 0.018], [0.5, 0.05], [0.453, 0.13], [0.414, 0.235], [0.382, 0.33], [0.33, 0.41], [0.29, 0.5], [0.274, 0.575], [0.288, 0.63], [0.264, 0.68], [0.227, 0.765],
  [0.206, 0.835], [0.197, 0.93], [0.19, 1.04], [1.05, 1.04], [1.05, 0.62], [0.965, 0.62], [0.906, 0.585], [0.844, 0.475], [0.8, 0.48], [0.786, 0.555], [0.766, 0.61],
  [0.775, 0.46], [0.757, 0.3], [0.71, 0.165], [0.656, 0.07],
];
/** The still's own horizon, share of its height. */
const HORIZON = 0.573;

/** Metres: a stalk with its tassel, and the way to the camera at which a metre is one css px (perspective). */
export const TALL = 2.45;
export const LENS = 640;

export interface CornScene extends SurfaceScene {
  horizon: number;
  /** Css px a metre is: the farthest row, the nearest, and where the letters stand. */
  far: number;
  near: number;
  title: number;
  /** The field ends here on the right (css px): from there on the still is alone. */
  end: number;
  /** Where the field begins to cover the picture: above it nothing is drawn (phones), css px. */
  top: number;
}

export function placeCorn(s: SurfaceScene): CornScene {
  const horizon = s.still.top + HORIZON * s.still.height;
  const right = s.ink.left + s.ink.width;
  const end = s.phone ? s.width + 60 : clamp(s.still.left + 0.29 * s.still.width, right + 60, s.width);
  return { ...s, horizon, far: s.phone ? 11 : 14, near: s.phone ? 132 : 225, title: s.phone ? 58 : 104, end, top: s.phone ? s.ink.top - 70 : -80 };
}

/** The farthest row's tops: a hill behind the title that comes down to the still's own flat land. */
export const ridgeOf = (s: CornScene) => {
  const right = s.ink.left + s.ink.width;
  return s.phone ? { left: s.ink.top - 52, right: s.ink.top - 40, from: 0, to: s.width } : { left: Math.max(44, s.ink.top - 128), right: s.horizon - 26, from: right - 20, to: s.end + 20 };
};

/** Screen height of the tassels of the row with `k` px a metre at `x`: the hill, tall corn right behind the title, heads over its foot, and tall corn at both sides. */
export function topsAt(s: CornScene, x: number, k: number): number {
  const right = s.ink.left + s.ink.width;
  const foot = s.ink.top + s.ink.height;
  const wave = Math.sin(x * 0.011 + k * 0.05) * 5 + Math.sin(x * 0.027 - k * 0.09) * 3;
  const hill = ridgeOf(s);
  const ridge = lerp(hill.left, hill.right, smoothstep(hill.from, hill.to, x));
  const behind = clamp(Math.log(k / s.far) / Math.log(s.title / s.far), 0, 1);
  const wall = s.ink.top - (s.phone ? 12 : 30);
  if (k <= s.title) return lerp(ridge, Math.max(ridge - 14, wall), Math.pow(behind, 1.15)) + wave * (0.5 + behind);
  const q = clamp((k - s.title) / (s.near - s.title), 0, 1);
  // Over the letters only heads reach up to their foot; the nearer the row, the deeper it stands.
  const low = lerp(foot - s.ink.height * 0.26, foot + (s.phone ? 120 : 135), Math.pow(clamp((q - 0.12) / 0.88, 0, 1), 0.85));
  const beside = s.phone ? Math.max(1 - smoothstep(-8, 26, x), smoothstep(s.width - 26, s.width + 8, x)) : Math.max(smoothstep(right + 40, right + 92, x), 1 - smoothstep(-26, 26, x));
  return lerp(low, wall - (s.phone ? -16 : 34) * q, beside) + wave * (1 + q);
}

export interface Stalk {
  x: number;
  root: number;
  k: number;
  yaw: number;
  /** Height as a share of TALL. */
  size: number;
  tone: number;
  seed: number;
  shape: number;
}

export const SHAPES = 3;

/** Every stalk, the farthest first. */
export function plantCorn(s: CornScene, rng: Rng): Stalk[] {
  const out: Stalk[] = [];
  const step = 1.165;
  const right = s.ink.left + s.ink.width;
  for (let k = s.far; k <= s.near * 1.001; k *= step) {
    // Between the row behind the letters and the first one before them there is a lane.
    if (k > s.title * 0.99 && k < s.title * 1.2) continue;
    const apart = k * lerp(0.36, 0.47, smoothstep(s.title * 0.4, s.title * 1.3, k));
    for (let x = -k * 0.4 - apart * rng(); x < s.end + k * 0.35; x += apart * between(rng, 0.72, 1.28)) {
      const size = between(rng, 0.86, 1.1);
      const kk = k * between(rng, 1, step * 0.985);
      // Beside the letters the leaves point to us and away, not across them.
      const clear = kk > s.title && ((x > right - 20 && x < right + kk * 0.85) || x < s.ink.left);
      const root = topsAt(s, x, kk) + TALL * kk * lerp(1, size, 0.45);
      out.push({ x, k: kk, root, yaw: clear ? Math.PI / 2 + between(rng, -0.35, 0.35) : between(rng, -0.75, 0.75) + (rng() < 0.5 ? 0 : Math.PI), size, tone: rng(), seed: rng(), shape: Math.floor(rng() * SHAPES) });
    }
  }
  return out.sort((a, b) => a.k - b.k);
}

/** Metres on the ground: to the right of the middle, and away from us. */
export const ground = (s: CornScene, x: number, k: number) => ({ x: (x - s.ink.left - s.ink.width / 2) / k, z: LENS / k });
export const screenX = (s: CornScene, gx: number, k: number) => gx * k + s.ink.left + s.ink.width / 2;

/** Which row's tops stand at this height of the screen: the corn a hand at (x, y) is over. */
export function rowAt(s: CornScene, x: number, y: number): number {
  let [lo, hi] = [s.far * 1.5, s.near * 0.86];
  // The tops come down the screen towards us, or (at the sides) go up: the first row that reaches the hand from behind.
  const down = topsAt(s, x, hi) > topsAt(s, x, lo);
  if (!down) return hi * 0.8;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    // A hand holds on to a stalk a little under its tassel.
    if (topsAt(s, x, mid) + 0.35 * mid < y) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
