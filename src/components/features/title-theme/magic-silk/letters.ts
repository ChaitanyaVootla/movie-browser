/**
 * The title's letters as things on a stage: each one stands, is gone, comes up through the boards or drops through them.
 * What they push into a silk that lies on them is one map of heights. Pure.
 */
import type { LetterBox, Stage } from "./stage";

/** Fall of a letter, px/s² for a letter 80 px tall. */
const FALL = 2600;

export interface Actor {
  /** Which letter it looks like. */
  look: number;
  /** Where it stands: its own place or somewhere else. */
  x: number;
  /** The boards under it. */
  floor: number;
  here: boolean;
  /** How far it is under (+) or over (-) its place, px, and how fast it moves. */
  dy: number;
  vy: number;
  going: "still" | "up" | "down" | "drop";
  /** Seconds before it moves. */
  wait: number;
  /** 0..1: how much of its shape stands under a silk (also of one that is gone and has not been missed yet). */
  form: number;
  /** Where a lift or a drop ends (0 = its place). */
  aim: number;
  /** Its shape is still felt under the silk although it has gone. */
  keep: boolean;
  /** A silk lies over all of it, and since when it has been so or not. */
  under: boolean;
  since: number;
  /** How much of it lies under the silk, 0..1, as last looked at, and where it stood then. */
  part: number;
  seenAt: number;
  /** It is on its way somewhere else: nobody brings it back meanwhile. */
  sent: boolean;
  /** Warm light out of the open boards. */
  glow: number;
}

export const actorOf = (l: LetterBox, look: number, floor: number): Actor => ({ look, x: l.x, floor, here: true, dy: 0, vy: 0, going: "still", wait: 0, form: 1, aim: 0, keep: false, under: false, since: 0, part: 0, seenAt: -1, sent: false, glow: 0 });

/** One step of a letter's own movement. Returns true while it moves. */
export function moveActor(a: Actor, h: number, cap: number, dt: number): boolean {
  const lit = a.going === "up" || a.going === "down" ? 1 : 0;
  a.glow += (lit * (a.wait > 0.12 ? 0 : 1) - a.glow) * Math.min(1, dt * (lit ? 16 : 5));
  if (a.going === "still") return a.glow > 0.01;
  a.wait -= dt;
  if (a.wait > 0) return true;
  if (a.going === "up") {
    // Pushed up by a lift with a spring under it: a little too far, then it stands.
    a.vy += ((a.aim - a.dy) * 210 - a.vy * 17) * dt;
    a.dy += a.vy * dt;
    if (Math.abs(a.dy - a.aim) < 0.15 && Math.abs(a.vy) < 6) [a.dy, a.vy, a.going] = [a.aim, 0, "still"];
    return true;
  }
  a.vy += FALL * (cap / 80) * dt;
  a.dy += a.vy * dt;
  if (a.going === "down" && a.dy > h + 6) [a.here, a.going, a.dy, a.vy, a.form] = [false, "still", 0, 0, 0];
  if (a.going === "drop" && a.dy >= a.aim) {
    a.dy = a.aim;
    // It lands heavily, and once more lightly.
    if (a.vy > 90 * (cap / 80)) a.vy *= -0.2;
    else [a.vy, a.going] = [0, "still"];
  }
  return true;
}

/** Three passes of a box blur, close to a round one. */
export function soften(src: Float32Array, w: number, h: number, r: number): Float32Array {
  let a = src;
  for (let pass = 0; pass < 3; pass++) {
    for (const across of [true, false]) {
      const out = new Float32Array(a.length);
      const [n, m, step, line] = across ? [w, h, 1, w] : [h, w, w, 1];
      for (let j = 0; j < m; j++) {
        let sum = 0;
        const at = (i: number) => (i < 0 || i >= n ? 0 : a[j * line + i * step]);
        for (let i = -r; i <= r; i++) sum += at(i);
        for (let i = 0; i < n; i++) {
          out[j * line + i * step] = sum / (2 * r + 1);
          sum += at(i + r + 1) - at(i - r);
        }
      }
      a = out;
    }
  }
  return a;
}

/** One letter's own piece of the map, with room round it for the cloth's slope. */
export interface Stamp {
  cols: number;
  rows: number;
  pad: number;
  h: Float32Array;
}
/** From how much ink is in every cell (0..1) to the shape cloth takes over it: flat on top, a soft shoulder, a long foot. */
export function stampOf(ink: Float32Array, cols: number, rows: number, pad: number): Stamp {
  const near = soften(ink, cols, rows, 4);
  const wide = soften(ink, cols, rows, 5);
  // Round everywhere: a kink here would be drawn as a thin line round the letter.
  return { cols, rows, pad, h: near.map((v, i) => 1 - (1 - (v * 0.55 + wide[i] * 0.45)) ** 1.4) };
}

/** Numbers per letter in the list of shapes: where it goes, where it is in the row of stamps, how deep, its boards. */
export const SHAPE_FIELDS = 12;

/** Which shapes stand under the silk and where; the graphics card draws them into one map of heights. */
export class Shapes {
  /** All stamps in a row, 0..1. */
  readonly row: { cols: number; rows: number; h: Float32Array };
  private readonly from: number[] = [];
  /** The map: its corner, the size of a cell in px, its cells. */
  readonly zone: { left: number; top: number; step: number; cols: number; rows: number };
  readonly list = new Float32Array(24 * SHAPE_FIELDS);
  count = 0;
  private readonly was = new Float32Array(24 * 4);
  private seen = -1;

  constructor(
    private readonly s: Stage,
    step: number,
    private readonly stamps: readonly Stamp[],
  ) {
    const last = s.letters[s.letters.length - 1];
    const left = Math.min(...s.letters.map((l) => l.x)) - step * 18;
    const top = s.floors[0] - s.cap * 0.55 - s.stack - step * 18;
    const right = Math.max(last.x + last.w, s.away.x + s.cap * 1.2) + step * 18;
    this.zone = { left, top, step, cols: Math.ceil((right - left) / step), rows: Math.ceil((s.floors[1] + step * 18 - top) / step) };
    const cols = stamps.reduce((sum, m) => sum + m.cols, 0);
    const rows = Math.max(...stamps.map((m) => m.rows));
    const h = new Float32Array(cols * rows);
    let x = 0;
    for (const m of stamps) {
      this.from.push(x);
      for (let j = 0; j < m.rows; j++) h.set(m.h.subarray(j * m.cols, (j + 1) * m.cols), j * cols + x);
      x += m.cols;
    }
    this.row = { cols, rows, h };
  }

  /** How thick the letters are. */
  get deep(): number {
    return this.s.cap * 0.2;
  }

  /** Returns whether anything has changed since the last time. */
  update(actors: readonly Actor[]): boolean {
    const { was, list, stamps, row, s } = this;
    const step = this.zone.step;
    let changed = this.seen !== actors.length;
    this.seen = actors.length;
    actors.forEach((a, i) => {
      const [k, y] = [i * 4, a.floor + a.dy];
      if (was[k] === a.look && Math.abs(was[k + 1] - a.x) + Math.abs(was[k + 2] - y) + Math.abs(was[k + 3] - a.form) < 0.004) return;
      [was[k], was[k + 1], was[k + 2], was[k + 3]] = [a.look, a.x, y, a.form];
      changed = true;
    });
    if (!changed) return false;
    this.count = 0;
    for (const a of actors) {
      if (a.form < 0.01) continue;
      const m = stamps[a.look];
      const l = s.letters[a.look];
      const y = a.floor - (s.floors[l.line] - l.y) + a.dy;
      list.set([a.x - m.pad * step, y - m.pad * step, m.cols * step, m.rows * step, this.from[a.look] / row.cols, 0, m.cols / row.cols, m.rows / row.rows, this.deep * a.form * (l.line ? 1 : 0.55), a.floor + step * (a.dy > 0.5 ? 4 : 15), 0, 0], this.count * SHAPE_FIELDS);
      this.count++;
    }
    return true;
  }
}
