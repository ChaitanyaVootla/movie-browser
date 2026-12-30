/** Where the mirrors stand (pure): seen from above, x to the right, z away from us, px of the plane the title and the still stand in. */
import { clamp, type Point, type Rect } from "../kit/geometry";

export const PANES = 5;

export interface Pane {
  x: number;
  z: number;
  /** Half its width. */
  half: number;
  /** Radians; 0 faces us, more turns it to the right. */
  turn: number;
}

export interface Hall {
  /** The eye: over the still's own corridor, higher than the title so that its copies climb away from it, `far` px before the plane of the title. */
  eye: Point;
  far: number;
  panes: Pane[];
  /** Ceiling end and floor, from the eye's height down. */
  top: number;
  floor: number;
  /** The mirror wall that throws all of it back; from our side one looks through it. */
  back: number;
  /** The hall ends here before him. */
  end: number;
}

/** A pane at `at` (px on the screen), `z` deep, that shows us what stands at `sees` in the plane of the title. */
export function aim(eye: Point, far: number, at: number, z: number, sees: number): number {
  const x = eye.x + ((at - eye.x) * z) / far;
  const out = Math.atan2(at - eye.x, far);
  const back = Math.atan2(sees - x, z - far);
  return (back - out) / 2;
}

/** Where the panes stand on the screen (shares up to the end), how deep, how wide, and what they show (shares of the title, then beyond it the still). */
const PLAN = [
  [0.05, 1.5, 0.2, 0.5],
  [0.27, 1.85, 0.13, 1.83],
  [0.47, 1.6, 0.16, 0.5],
  [0.7, 1.45, 0.14, 1.83],
  [0.9, 1.9, 0.16, 0.5],
] as const;
const PLAN_PHONE = [
  [0.0, 1.45, 0.24, 0.5],
  [0.27, 1.9, 0.24, 0.35],
  [0.5, 1.5, 0.17, 0.62],
  [0.75, 1.9, 0.24, 0.6],
  [1.0, 1.45, 0.24, 0.45],
] as const;

export function hallFor(width: number, height: number, ink: Rect, still: Rect, people: readonly Point[], phone: boolean): Hall {
  const he = people.reduce((m, p) => Math.min(m, p.y < height * 0.62 ? p.x : Infinity), Infinity);
  const eye = phone ? { x: width * 0.52, y: ink.top - 34 } : { x: still.left + 0.43 * still.width, y: Math.max(20, ink.top - 0.2 * ink.height) };
  const end = phone ? width : clamp(he - 30, width * 0.34, width);
  const far = phone ? width * 1.35 : clamp(end * 1.15, 520, 1300);
  const panes = (phone ? PLAN_PHONE : PLAN).map(([at, deep, half, sees]) => {
    const [x, z] = [at * end, deep * far];
    return { x: eye.x + ((x - eye.x) * z) / far, z, half: half * end * deep * 0.62, turn: aim(eye, far, x, z, ink.left + sees * ink.width) };
  });
  return { eye, far, panes, top: -(phone ? 150 : eye.y * 1.7 + 30), floor: phone ? 250 : (height - eye.y) * 1.16, back: 0.45 * far, end };
}
