/** The eye over the title: how it leans after the pointer, further while held, round the title when dragged, and swings back. Pure. */
import { clamp, stepSpring, type Point, type Spring } from "../kit";
import type { Room } from "./layout";

/** As far as a drag turns the view, radians. */
const MOST_TURN = 0.95;

export interface Lean {
  /** -1..1 both ways, where the pointer wants it. */
  want: Point;
  x: Spring;
  y: Spring;
  /** 0 = straight over the title, 1 = leaned over its edge. */
  open: Spring;
  opened: boolean;
  /** Turn round the title. */
  turn: Spring;
  turnTo: number;
  held: boolean;
  /** How far further it leans while held. */
  over: Spring;
  /** Pushed by itself. */
  own: Point;
  /** How far the page has scrolled past, 0 to 1: you lean out after it. */
  past: number;
}

const still = (x: number): Spring => ({ x, v: 0 });
export const newLean = (open = 0): Lean => ({ want: { x: 0, y: 0 }, x: still(0), y: still(0), open: still(open), opened: open > 0.5, turn: still(0), turnTo: 0, held: false, over: still(0), own: { x: 0, y: 0 }, past: 0 });

/** Soft at the middle, a clear stop at the end. */
const eased = (v: number) => {
  const n = clamp(v, -1, 1);
  return n * (1.5 - 0.5 * n * n);
};

/** The pointer (px on the hero) as a wish to lean. */
export function lookAt(lean: Lean, room: Room, p: Point | null): void {
  if (!p) {
    lean.want = { x: 0, y: 0 };
    return;
  }
  const { ink, width, height } = room;
  lean.want = { x: eased((p.x - ink.left - ink.width * 0.55) / (width * 0.42)), y: eased((p.y - ink.top - ink.height * 0.5) / (height * 0.5)) };
}

export function turnBy(lean: Lean, room: Room, dx: number): void {
  const n = clamp(dx / (room.ink.width * 0.75), -1.6, 1.6);
  // Gives less and less towards its stop.
  lean.turnTo = MOST_TURN * Math.tanh(n * 1.25);
}

export function letGo(lean: Lean): void {
  lean.turnTo = 0;
  lean.held = false;
}

/** One step; true while it still moves enough to be seen. */
export function stepLean(l: Lean, dt: number): boolean {
  stepSpring(l.x, l.held ? l.want.x * 0.35 : clamp(l.want.x + l.own.x, -1.15, 1.15), dt, 0.55, 0.86);
  stepSpring(l.y, l.held ? l.want.y * 0.35 : clamp(l.want.y + l.own.y - 1.1 * l.past, -1.6, 1.15), dt, 0.55, 0.86);
  stepSpring(l.open, l.opened ? 1 : 0, dt, 0.36, 0.74);
  stepSpring(l.over, l.held ? 1 : 0, dt, l.held ? 0.55 : 0.42, 0.88);
  // Follows the hand closely, swings back softly past the middle once.
  stepSpring(l.turn, l.turnTo, dt, l.held ? 1.5 : 0.5, l.held ? 0.95 : 0.55);
  const moving = Math.abs(l.x.v) + Math.abs(l.y.v) + Math.abs(l.open.v) + Math.abs(l.over.v) + Math.abs(l.turn.v);
  return moving > 0.012;
}

/** The point straight below the eye, and how high the eye hangs over the roofs. `gain` from the title look. */
export function eyeOver(room: Room, l: Lean, gain = 1): { nadir: Point; eye: number } {
  const { ink, u } = room;
  const c = { x: ink.left + ink.width * 0.5, y: ink.top + ink.height * 0.45 };
  const open = 0.06 + 0.94 * l.open.x;
  const far = 1 + 0.42 * l.over.x;
  const rx = (room.nadir.x - c.x + l.x.x * 78 * u * gain) * open * far;
  const ry = (room.nadir.y - c.y + l.y.x * 34 * u * gain) * open * far;
  const [cos, sin] = [Math.cos(l.turn.x), Math.sin(l.turn.x)];
  const y = c.y + rx * sin + ry * cos;
  // Never below the title: the words there stay dark and quiet.
  return { nadir: { x: c.x + rx * cos - ry * sin, y: Math.min(y, ink.top + ink.height * 0.42) }, eye: room.eye * (1 - 0.13 * l.over.x) };
}
