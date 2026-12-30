/** Data rot: where the dark that runs out of him lies. Pure. */
import type { SurfaceScene } from "../kit/surface/measure";

export const PICTURE = "4ceSkV7cmCon4exXaZwuhW1VdE0";

/** His back, hood, face and chest, in shares of the still. */
export const PEOPLE: readonly (readonly [number, number])[] = [
  [0.31, 1.04], [0.313, 0.95], [0.321, 0.85], [0.336, 0.78], [0.346, 0.7], [0.361, 0.62], [0.381, 0.545], [0.405, 0.475], [0.429, 0.43], [0.437, 0.37], [0.431, 0.3], [0.42, 0.24],
  [0.42, 0.18], [0.44, 0.13], [0.47, 0.1], [0.52, 0.093], [0.57, 0.108], [0.604, 0.128], [0.606, 0.19], [0.607, 0.25], [0.615, 0.28], [0.63, 0.335], [0.624, 0.355], [0.619, 0.375],
  [0.622, 0.39], [0.614, 0.42], [0.614, 0.45], [0.6, 0.467], [0.566, 0.463], [0.551, 0.5], [0.536, 0.56], [0.541, 0.63], [0.549, 0.7], [0.556, 0.8], [0.558, 1.04],
];

export interface RotScene extends SurfaceScene {
  /** Upper edge of the dark, css px. */
  dark: number;
  /** The dark ends here on the right: behind his back. */
  back: number;
  /** From here to there the layer gives way to the page's own picture. */
  end: readonly [from: number, to: number];
}

export function placeRot(s: SurfaceScene): RotScene {
  const at = (u: number) => s.still.left + u * s.still.width;
  if (s.phone) return { ...s, dark: s.ink.top - 14, back: s.width + 60, end: [s.width + 40, s.width + 90] };
  return { ...s, dark: s.ink.top - 30, back: at(0.45), end: [at(0.8), at(0.97)] };
}
