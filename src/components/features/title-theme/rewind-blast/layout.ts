/** Rewind blast: where the ground breaks open. Pure. */
import { clamp } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface/measure";

export const PICTURE = "4V1yIoAKPMRQwGBaSses8Bp2nsi";

/** Her blade, hand, arm and hair, then his face, hair and pack, in shares of the still. */
export const PEOPLE: readonly (readonly [number, number])[] = [
  [0.298, 1.04], [0.304, 0.88], [0.312, 0.83], [0.294, 0.74], [0.275, 0.72], [0.277, 0.68], [0.3, 0.665], [0.345, 0.65], [0.4, 0.612], [0.43, 0.58], [0.433, 0.53],
  [0.452, 0.47], [0.472, 0.45], [0.456, 0.42], [0.45, 0.37], [0.457, 0.32], [0.475, 0.298], [0.5, 0.29], [0.527, 0.312], [0.542, 0.36], [0.542, 0.42], [0.575, 0.41],
  [0.602, 0.43], [0.614, 0.475], [0.63, 0.47], [0.618, 0.44], [0.632, 0.36], [0.638, 0.3], [0.66, 0.258], [0.643, 0.245], [0.638, 0.212], [0.62, 0.193], [0.615, 0.17],
  [0.618, 0.12], [0.598, 0.075], [0.612, 0.03], [0.64, -0.04], [0.725, -0.04], [0.737, 0.1], [0.755, 0.145], [0.8, 0.175], [0.85, 0.14], [0.893, 0.16], [0.9, 0.195],
  [0.975, 0.195], [0.988, 0.3], [0.992, 0.5], [0.972, 0.62], [0.972, 0.75], [1.005, 0.95], [1.005, 1.04],
];

export interface BlastScene extends SurfaceScene {
  /** Where the ground breaks open. */
  foot: { x: number; y: number };
  /** How far the farthest of it flies, css px. */
  reach: number;
  /** Where the land begins, css px from the top. */
  horizon: number;
  /** From here to there the layer gives way to the page's own picture. */
  end: readonly [from: number, to: number];
  /** Where a click may break it open. */
  room: readonly [left: number, right: number];
}

export function placeBlast(s: SurfaceScene): BlastScene {
  const at = (u: number) => s.still.left + u * s.still.width;
  if (s.phone) {
    const foot = { x: s.width * 0.13, y: s.height - 34 };
    return { ...s, foot, reach: Math.min(s.height * 0.76, 370), horizon: s.height - 74, end: [s.width + 40, s.width + 90], room: [24, s.width - 24] };
  }
  // Between the two groups of men, far behind her: there the picture has room.
  const x = at(0.115) < s.ink.left + s.ink.width * 0.8 ? at(0.17) : clamp(at(0.115), s.ink.left + s.ink.width * 0.9, s.width - 200);
  return {
    ...s, foot: { x, y: s.height * 0.918 }, reach: s.height * 0.86, horizon: s.still.top + 0.81 * s.still.height,
    end: [Math.max(at(0.18), x + 40), Math.max(at(0.35), x + 200)], room: [s.ink.left + 40, Math.max(x + 40, at(0.3))],
  };
}
