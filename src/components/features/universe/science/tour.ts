import type { SpinMode } from "@/lib/interstellar/kerr";
import { markingFrame, type Frame, type MarkingId } from "./markings";

/**
 * The guided tour: what each step does to the model besides moving the camera
 * (the camera's height and zoom are in the step's `pose`, with the words, in
 * `src/lib/universes/interstellar.ts`). Keyed by the step's id.
 */
export interface TourScene {
  /** The point of the model brought to the stage's centre, r_s. */
  fx: number;
  fy: number;
  /** The marking whose outline is drawn at this step. */
  show: MarkingId | null;
  light: "film" | "colour" | "real";
  spin: SpinMode;
  /** The disk switched off: lensing alone. */
  hideDisk?: boolean;
  /** Only the light that went round the hole at least once. */
  loopedOnly?: boolean;
}

const PLAIN: TourScene = { fx: 0, fy: 0, show: null, light: "film", spin: "none" };

export const TOUR_SCENES: Record<string, TourScene> = {
  lensing: { ...PLAIN, show: "ring", hideDisk: true },
  "edge-on": { ...PLAIN, show: "arc" },
  above: { ...PLAIN, show: "disk" },
  below: { ...PLAIN, show: "arc" },
  "photon-ring": { ...PLAIN, fy: 0.5, loopedOnly: true },
  accurate: { ...PLAIN, light: "real" },
  miller: { ...PLAIN, fx: -0.5, fy: -0.3, show: "miller", spin: "gargantua" },
};

export function tourScene(id: string): TourScene {
  return TOUR_SCENES[id] ?? PLAIN;
}

/** A tour step's camera as a frame. On a phone the stage is small, so steps sit a little closer. */
export function tourFrame(id: string, pose: { elevationDeg: number; zoom: number }, wide: boolean): Frame {
  const scene = tourScene(id);
  // A step about the Einstein ring uses the ring marking's own framing: the
  // whole circle, clear of the title on a wide screen and inside a phone's stage.
  if (scene.show === "ring") return { ...markingFrame("ring", wide, 0), elevationDeg: pose.elevationDeg };
  return { elevationDeg: pose.elevationDeg, zoom: pose.zoom * (wide ? 1 : 1.1), fx: scene.fx, fy: scene.fy };
}
