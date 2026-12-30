/**
 * A press and what becomes of it (pure): every quick movement is a cut, wherever it begins, crosses or
 * ends; a slow one shoves; only a press that stayed where it was is a click.
 */
import { clamp, DRAG_SLOP_PX, type Point } from "../kit";
import { extend, type PathPoint } from "./strokes";

/** Up to here a press has not moved. */
export const STILL_PX = DRAG_SLOP_PX;
/** The hand's speed is that of its last moments, ms. */
const RECENT_MS = 60;
/** Browsers send moves once per frame: a longer silence before a move was a rest, not a slow move. */
const LONGEST_STEP_MS = 34;

export type Mode = "cut" | "shove";

export interface Hand {
  path: PathPoint[];
  /** What it has done lately. */
  moves: { at: number; step: number; took: number }[];
  /** Null: too early to tell. */
  mode: Mode | null;
  /** The cut it is drawing. */
  cut: PathPoint[] | null;
  /** The heavy tool that lags behind the finger, and how far it has come. */
  tool: Point;
  slid: number;
  to: Point;
  speed: number;
  /** When it began to move, ms. */
  from: number;
  last: number;
  way: number;
  /** After a cut it shoves only from here on: a hand that comes to rest leaves no hole. */
  after: number;
}

export function takeUp(x: number, y: number, now: number): Hand {
  return { path: [{ x, y, s: 0 }], moves: [], mode: null, cut: null, tool: { x, y }, slid: 0, to: { x, y }, speed: 0, from: now, last: now, way: 0, after: 0 };
}

export function follow(h: Hand, x: number, y: number, now: number): void {
  const step = extend(h.path, x, y);
  if (step === 0) return;
  if (h.cut) extend(h.cut, x, y);
  const took = clamp(now - h.last, 0, LONGEST_STEP_MS);
  if (h.way < STILL_PX) h.from = now - took;
  h.last = now;
  h.way += step;
  h.to = { x, y };
  h.moves = [...h.moves.filter((m) => now - m.at < RECENT_MS), { at: now, step, took }];
  const [way, time] = h.moves.reduce(([a, b], m) => [a + m.step, b + m.took], [0, 0]);
  h.speed = Math.max(h.speed * 0.6, (way / Math.max(16, time)) * 1000);
  if (h.path.length > 200) h.path.splice(0, 150);
}

/** Fast or slow, with some memory so that it does not flutter. */
export function modeOf(was: Mode | null, speed: number, fast: number): Mode {
  return speed > (was === "cut" ? fast * 0.45 : fast) ? "cut" : "shove";
}

/** The part of its way that belongs to the movement it is in. */
const lately = (h: Hand): PathPoint[] => {
  const part = h.path.slice(-h.moves.length - 1);
  return part.map((p) => ({ ...p, s: p.s - part[0].s }));
};

/** One frame: what the hand is doing now. A cut it has just ended comes back as `ended`. */
export function work(h: Hand, now: number, dt: number, fast: number): { mode: Mode | null; ended: PathPoint[] | null } {
  if (h.mode === null) {
    const since = (now - h.from) / 1000;
    if (h.way <= STILL_PX || (h.way < 34 && since < 0.1)) return { mode: null, ended: null };
    h.speed = Math.max(h.speed, h.way / Math.max(0.03, since));
  }
  const mode = modeOf(h.mode, h.speed, fast);
  let ended: PathPoint[] | null = null;
  if (mode === "cut") h.cut ??= h.mode === null ? h.path.map((p) => ({ ...p })) : lately(h);
  else if (h.cut) {
    ended = h.cut;
    h.cut = null;
    h.after = h.way + 30;
  }
  h.mode = mode;
  // A hand that stands still is slow.
  h.speed *= Math.exp(-dt * 9);
  return { mode, ended };
}

/** Let go: the cut that flies on from here, if there is one. No frame need have seen the hand at all. */
export function release(h: Hand, fast: number): PathPoint[] | null {
  if (h.cut) return h.cut;
  if (isStill(h)) return null;
  if (h.mode === null) return h.path;
  return h.speed > fast ? lately(h) : null;
}

export const isStill = (h: Hand): boolean => h.way <= STILL_PX;
