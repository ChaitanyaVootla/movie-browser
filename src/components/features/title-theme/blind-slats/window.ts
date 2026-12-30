/** Where the window stands (pure): her room's left wall, seen along it, runs away from us towards a point behind her. */
import { clamp, type Point, type Rect } from "../kit/geometry";

export interface Window {
  /** The point all slats run towards, and the height of the eye. */
  far: Point;
  /** Where the window ends on the right. */
  end: number;
  /** From slat to slat at the hero's left edge, css px. */
  pitch: number;
  /** Slats above the eye; and all of them. */
  above: number;
  count: number;
  /** The searchlight's place outside: along the wall, down, away from it. */
  lamp: readonly [number, number, number];
}

/** On the wall a length is what it would be at the hero's left edge; along the wall it is also the distance from the eye. */
export const alongAt = (w: Pick<Window, "far">, x: number) => (w.far.x * w.far.x) / (w.far.x - x);
export const downAt = (w: Pick<Window, "far">, x: number, y: number) => ((y - w.far.y) * w.far.x) / (w.far.x - x);

/** The lamp so that one sees it at `x`, `y` through the window, `out` px outside. */
export function lampAt(far: Point, x: number, y: number, out: number): readonly [number, number, number] {
  const along = ((far.x + out) * far.x) / (far.x - x);
  return [along, ((y - far.y) * along) / far.x, out];
}

export function windowFor(width: number, height: number, ink: Rect, people: readonly Point[], phone: boolean): Window {
  const far = phone ? { x: width * 1.45, y: ink.top + ink.height * 0.3 } : { x: Math.max(ink.left + ink.width * 1.55, width * 0.75), y: height * 0.36 };
  const she = people.reduce((m, p) => Math.min(m, p.y < height * 0.6 ? p.x : Infinity), Infinity);
  const end = phone ? width + 30 : clamp(Math.min(ink.left + ink.width + 90, she - 60), width * 0.3, far.x * 0.62);
  const pitch = phone ? 25 : clamp(height * 0.072, 26, 44);
  const k = far.x / (far.x - Math.min(end, width));
  const above = Math.ceil((far.y * k) / pitch) + 1;
  const count = above + Math.ceil(((height - far.y) * k) / pitch) + 1;
  return { far, end, pitch, above, count, lamp: lampAt(far, phone ? width * 0.3 : width * 0.17, phone ? ink.top - 34 : height * 0.13, far.x * 0.62) };
}
