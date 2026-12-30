/** Where the crowd lies and where it comes from, on this still (pure). Measured on /b8L5W6agQL2vyfnJDF4CkfIGa0O.jpg. */
import { clamp, smoothstep, type Point } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface";
import type { Ground, Tower } from "./swarm";

export const PICTURE = "b8L5W6agQL2vyfnJDF4CkfIGa0O";
/** The helicopter and the heap of the still, with everybody on them. */
export const THEM: readonly (readonly [number, number])[] = [[0.02, 0.26], [0.28, 0.14], [0.55, 0.03], [0.6, 0.35], [0.8, 0.44], [1, 0.75], [1, 1], [0.66, 1], [0.55, 0.72], [0.48, 0.73], [0.3, 0.5], [0.1, 0.34]];
/** The still's own heap stands here at its foot: ours comes out from under it. */
const FOOT = { u: 0.7, v: 0.955 };
/** Far away more of them run from there to the left, shares of the still. */
const FAR: readonly (readonly [number, number])[] = [[0.71, 0.93], [0.6, 0.875], [0.47, 0.835], [0.33, 0.8], [0.18, 0.775], [0.02, 0.77], [-0.2, 0.78]];
/** The Z in the title, share of its width: the highest thing there, so there they climb. */
export const Z = 0.6;

export interface Place {
  k: number;
  ground: Ground;
  /** Css px of half a figure's tile. */
  tall: number;
  heap: number;
  far: number;
  /** Where the letters stand. */
  foot: number;
  /** For the shader: where our picture ends over the page's: at the top from, to; at the bottom from this height on, up to there. */
  reach: readonly [number, number, number, number];
  towers: Tower[];
}

export function placeOf(s: SurfaceScene): Place {
  const { ink, still, phone } = s;
  const k = clamp(ink.width / 500, 0.66, 1.2);
  const right = ink.left + ink.width;
  const foot = ink.top + ink.height;
  const at = (u: number, v: number): Point => ({ x: still.left + u * still.width, y: still.top + v * still.height });
  const end = phone ? s.width + 60 : at(FOOT.u, 0).x;
  const low = phone ? foot : at(0, FOOT.v).y;
  const top = foot + 12 * k;
  // Under the title it lies as high as its foot, then it sinks towards the foot of the still's own heap.
  const base = (x: number): number =>
    top + (6 * Math.sin(x / (57 * k) + 1) + 4 * Math.sin(x / (23 * k))) * k + (phone ? -64 * k * smoothstep(s.width * 0.5, s.width * 0.82, x) : (low - top) * smoothstep(right + 30 * k, right + (end - right) * 0.62, x));
  // Where the title stands under the helicopter there is no room for a second tower beside it.
  const room = !phone && end - right > 420 * k;
  const unit = 3.5 * k;
  const deep = s.height - top + 20;
  const wide = Math.min(s.width, end);
  const far = phone ? [] : FAR.map(([u, v]) => at(u, v));
  return {
    k, foot, tall: 45 * k, far: phone ? 0 : 420,
    heap: Math.round(clamp((wide * deep) / (unit * unit) / 13, 500, 1800)),
    ground: { width: wide, hero: s.width, height: s.height, k, unit, base, deep, shy: foot + 8 * k, far },
    reach: [at(0.5, 0).x, at(0.66, 0).x, at(0, 0.8).y, at(0.76, 0).x],
    towers: [
      { x: ink.left + ink.width * Z, top: foot - 0.34 * ink.height, half: 160 * k, much: 1 },
      { x: ink.left + ink.width * 0.06, top: foot - 0.1 * ink.height, half: 120 * k, much: 1 },
      { x: right + 128 * k, top: at(0, 0.53).y, half: 170 * k, much: room ? 1 : 0 },
    ],
  };
}
