/** Where the wall of lamps stands (pure): the grid of the still's own rig, carried on to the left and towards us. */
import { clamp, type Point, type Rect } from "../kit/geometry";

export interface Wall {
  /** The lamp of column 0, row 0; columns count to the right, so the wall has negative ones. */
  x: number;
  y: number;
  /** One lamp to the right and one down, css px, at column 0. */
  right: Point;
  down: Point;
  /** How much nearer it comes per column to the left. */
  near: number;
  /** The wall ends here: x at the hero's top, and how far that end goes left per px down. On a phone y at the left, and per px right. */
  end: number;
  lean: number;
  /** How far the still goes to the right, css px. */
  shift: number;
}

/** The still is this wide on a desktop and stands at the right end of the hero. */
const STILL = 960;
/** The guitarist's elbow: share of the still, and css px from the top. */
const ELBOW = { at: 0.145, y: 310 };
const LEAN = 0.2;

export function wallFor(width: number, ink: Rect, phone: boolean): Wall {
  if (phone) {
    const k = width / 390;
    return { x: width, y: ink.top - 6 * k, right: { x: 26 * k, y: 2.1 * k }, down: { x: -2.2 * k, y: 27 * k }, near: 0.006, end: ink.top - 34 * k, lean: 0.08, shift: 0 };
  }
  // With less room the still steps aside, but never so far that the singer leaves the hero.
  const shift = clamp((1440 - width) * 0.5, 0, 150);
  const elbow = width - STILL * (1 - ELBOW.at) + shift;
  const end = Math.min(elbow - 14 + LEAN * ELBOW.y, ink.left + 2.1 * ink.width);
  return { x: end - 10, y: 16, right: { x: 31, y: 4.4 }, down: { x: -6.6, y: 33 }, near: 0.0085, end, lean: LEAN, shift };
}

/** The place of a lamp on the screen. */
export function lampAt(w: Wall, col: number, row: number): Point {
  const a = col / (1 + w.near * col);
  const b = row * (1 - w.near * a);
  return { x: w.x + w.right.x * a + w.down.x * b, y: w.y + w.right.y * a + w.down.y * b };
}

/** Column and row (with fractions) of a point of the screen. */
export function gridAt(w: Wall, x: number, y: number): Point {
  const det = w.right.x * w.down.y - w.down.x * w.right.y;
  const [dx, dy] = [x - w.x, y - w.y];
  const a = (dx * w.down.y - w.down.x * dy) / det;
  const b = (w.right.x * dy - dx * w.right.y) / det;
  const k = 1 - w.near * a;
  return { x: a / k, y: b / k };
}
