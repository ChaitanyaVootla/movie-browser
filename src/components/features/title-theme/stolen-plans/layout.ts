/** Stolen plans: where the hologram stands in the hero. Pure. */
import { clamp } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface/measure";

export const PICTURE = "mNrJnlKVaAcXKW38X38NnwpFYRo";

/** Her hair, scarf and shoulder, then his head and the droid's, in shares of the still. */
export const PEOPLE: readonly (readonly [number, number])[] = [
  [0.612, 0.19], [0.57, 0.215], [0.54, 0.29], [0.522, 0.39], [0.504, 0.455], [0.502, 0.54], [0.528, 0.6], [0.526, 0.655], [0.5, 0.69], [0.502, 0.75], [0.47, 0.82],
  [0.452, 0.92], [0.445, 1.04], [1.05, 1.04], [1.05, 0.34], [0.985, 0.23], [0.93, 0.195], [0.89, 0.235], [0.868, 0.18], [0.83, 0.115], [0.775, 0.088], [0.72, 0.112],
  [0.665, 0.145], [0.641, 0.2], [0.636, 0.235],
];

export interface PlansScene extends SurfaceScene {
  /** Middle and radius of the round thing, css px. */
  cx: number;
  cy: number;
  r: number;
  /** Where the projector lies on the floor. */
  floor: number;
  /** The long drawing over the title: left end, middle, length (0 = none). */
  side: readonly [x: number, y: number, long: number];
  /** From here to there our dark goes over into the still's own, css px. */
  seam: readonly [number, number];
}

export function placePlans(s: SurfaceScene): PlansScene {
  const right = s.ink.left + s.ink.width;
  const her = s.still.left + 0.5 * s.still.width;
  const seam = [s.still.left + 0.54 * s.still.width, s.still.left + 0.72 * s.still.width] as const;
  if (s.phone) {
    const r = Math.min(her * 0.5, s.ink.top * 0.47);
    return { ...s, cx: her * 0.5, cy: s.ink.top * 0.49, r, floor: s.ink.top - 2, side: [0, 0, 0], seam };
  }
  if (her - right < 200) {
    // Tablet: the title is as wide as the free side; the drawing stands over it.
    const r = Math.min(s.ink.top * 0.44, her * 0.4);
    return { ...s, cx: her * 0.52, cy: s.ink.top * 0.5, r, floor: s.ink.top - 6, side: [0, 0, 0], seam };
  }
  const r = clamp((her - right) * 0.56, 120, s.height * 0.4);
  return { ...s, cx: (right + her) / 2 + r * 0.02, cy: s.height * 0.455, r, floor: s.height * 0.895, side: [s.ink.left + 6, s.ink.top * 0.55, Math.min(s.ink.width * 0.72, 380)], seam };
}
