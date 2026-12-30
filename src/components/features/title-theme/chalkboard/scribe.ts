import { layRows, LINES, trace, type Row, type Slate } from "./lines";
import type { Pen } from "./letters";

/** Who writes what, when: the board's choreography without any drawing. Pure. */
interface Job {
  row: number;
  seconds: number;
  /** Rest after each word (slow), or only before the last one. */
  words: "none" | "each" | "last";
}
export interface Scribe {
  line: number;
  rows: Row[];
  /** Pen length written, per row. */
  done: number[];
  /** Smudged share, per row. */
  hurt: number[];
  jobs: Job[];
  /** Seconds the chalk waits before it goes on. */
  hold: number;
  /** Seconds into the wipe; < 0 = not wiping. */
  wipe: number;
  tip: Pen | null;
}
export const WIPE_SECONDS = 1.3;
/** The eraser's way from the ledge to the top corner. */
export const LIFT_SECONDS = 0.16;

/** The board as you find it: nearly full, the last line on its way. */
export function createScribe(slate: Slate, rows: number, line: number, rng: () => number): Scribe {
  const laid = layRows(LINES[line % LINES.length], slate, rows, rng);
  const last = laid.length - 1;
  return {
    line,
    rows: laid,
    done: laid.map((r, i) => (i < last ? r.length : 0)),
    hurt: laid.map(() => 0),
    jobs: [{ row: last, seconds: 3.4, words: "each" }],
    hold: 1.4,
    wipe: -1,
    tip: null,
  };
}

/** A click: wipe it all. False while a wipe runs. */
export function wipeAll(s: Scribe): boolean {
  if (s.wipe >= 0) return false;
  s.wipe = 0;
  s.jobs = [];
  s.hold = 0;
  s.tip = null;
  return true;
}

/** The first line at a hand's speed, then quicker and quicker, the last word a moment late. */
export function rowSeconds(i: number): number {
  return Math.max(0.2, 0.95 * 0.62 ** i);
}

function nextLine(s: Scribe, slate: Slate, rows: number, rng: () => number): void {
  s.line = (s.line + 1) % LINES.length;
  s.rows = layRows(LINES[s.line], slate, rows, rng);
  s.done = s.rows.map(() => 0);
  s.hurt = s.rows.map(() => 0);
  s.jobs = s.rows.map((_, i) => ({ row: i, seconds: rowSeconds(i), words: i === s.rows.length - 1 ? "last" : "none" }));
  s.hold = 0.25;
}

/** A hand dragged over the board at height y: the rows under it lose chalk. */
export function smudge(s: Scribe, y: number, amount: number): void {
  s.rows.forEach((r, i) => {
    if (s.done[i] > 0 && y > r.top - r.height * 0.4 && y < r.top + r.height * 1.4) s.hurt[i] = Math.min(1, s.hurt[i] + amount);
  });
}

/** Sends the chalk back over smudged rows. True when there is something to mend. */
export function mend(s: Scribe): boolean {
  if (s.wipe >= 0 || s.jobs.length) return false;
  const bad = s.hurt.flatMap((h, i) => (h > 0.25 ? [i] : []));
  for (const row of bad) {
    s.done[row] = 0;
    s.hurt[row] = 0;
    s.jobs.push({ row, seconds: 0.85, words: "none" });
  }
  s.hold = bad.length ? 0.2 : s.hold;
  return bad.length > 0;
}

/** Where the eraser is, 0..1 of the slate: quick passes from side to side, working down. */
export function eraserAt(seconds: number): Pen {
  const t = Math.min(1, Math.max(0, seconds - LIFT_SECONDS) / (WIPE_SECONDS - LIFT_SECONDS));
  const passes = 5;
  const k = (t * passes) % 2;
  const tri = k < 1 ? k : 2 - k;
  return { x: tri * tri * (3 - 2 * tri), y: Math.min(1, Math.max(0, t / 0.8 - 0.1 + 0.03 * Math.sin(t * 21))) };
}

export interface Step {
  ink?: (row: number, a: Pen, b: Pen) => void;
  /** The wipe just ended: the ghosts of the old line may fade before the new one. */
  wiped?: () => void;
}
/** Returns true while something moves; false = asleep for `s.hold` seconds (0 = for good). */
export function stepScribe(s: Scribe, dt: number, slate: Slate, rows: number, rng: () => number, on: Step): boolean {
  if (s.wipe >= 0) {
    s.wipe += dt;
    if (s.wipe >= WIPE_SECONDS) {
      s.wipe = -1;
      on.wiped?.();
      nextLine(s, slate, rows, rng);
    }
    return true;
  }
  if (s.hold > 0) {
    s.hold -= dt;
    return true;
  }
  const job = s.jobs[0];
  if (!job) return false;
  const row = s.rows[job.row];
  const from = s.done[job.row];
  // A hand's speed: it presses on at the start of a row and eases at the end.
  let to = Math.min(row.length, from + (row.length / job.seconds) * dt);
  const stop = job.words === "none" ? undefined : row.words.find((w) => w > from + 0.01);
  const rest = stop !== undefined && to >= stop && stop < row.length - 0.01 && (job.words === "each" || stop === row.words[row.words.length - 2]);
  if (rest) to = stop;
  s.tip = trace(row, from, to, (a, b) => on.ink?.(job.row, a, b));
  s.done[job.row] = to;
  if (rest) s.hold = job.words === "each" ? 2.6 + rng() * 2.2 : 1.5;
  else if (to >= row.length - 0.01) {
    s.done[job.row] = row.length;
    s.jobs.shift();
    s.hold = s.jobs.length ? 0.05 : 0;
    if (!s.jobs.length) s.tip = null;
  }
  return true;
}
