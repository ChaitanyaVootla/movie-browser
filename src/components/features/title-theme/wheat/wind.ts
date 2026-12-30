/**
 * One wind for the photograph's field and ours: a coarse sheet of damped springs over both. The
 * picture's pixels and every stalk read the same sheet, so a gust crosses the border without noticing it.
 * Pure. Lengths are picture pixels, times are seconds.
 */
import { clamp } from "../kit";
import { ridge } from "./outline";

export const COLS = 104;
export const ROWS = 8;
/** What the shaders read of a cell: bend (rad), parted by the hand (rad), pressed down (0..1), a brush of light. */
export const CHANNELS = 4;

export interface Gust {
  kind: "front" | "ring";
  /** Where a ring starts; a front starts at the field's end it comes from. */
  x: number;
  y: number;
  /** A front's direction, 1 = to the right. */
  dir: 1 | -1;
  speed: number;
  /** Length of the push, from its front backwards. */
  width: number;
  amp: number;
  age: number;
  seed: number;
}

export interface Hand {
  x: number;
  y: number;
  vx: number;
  /** Half the width of what it parts. */
  reach: number;
  /** Pressed: the hand goes deeper and the wheat takes longer to rise. */
  deep: boolean;
}

export interface Sheet {
  x0: number;
  x1: number;
  yBot: number;
  drop: number;
  bend: Float32Array;
  rate: Float32Array;
  part: Float32Array;
  partRate: Float32Array;
  press: Float32Array;
  own: Float32Array;
  /** The ridge over every column. */
  top: Float32Array;
  gusts: Gust[];
  /** Uploaded as it is. */
  out: Float32Array;
  time: number;
}

/** Depth is foreshortened: a step into the field is worth more than a step along it. */
const DEEP = 2.1;
const MAX_BEND = 1.05;

export function createSheet(x0: number, x1: number, yBot: number, drop: number): Sheet {
  const n = COLS * ROWS;
  const own = Float32Array.from({ length: n }, (_, i) => 5.2 + 1.1 * Math.sin(i * 12.9898) + 0.6 * Math.sin(i * 4.1));
  const zeros = () => new Float32Array(n);
  return { x0, x1, yBot, drop, bend: zeros(), rate: zeros(), part: zeros(), partRate: zeros(), press: zeros(), own,
    top: Float32Array.from({ length: COLS }, (_, c) => ridge(x0 + (c * (x1 - x0)) / (COLS - 1), drop)),
    gusts: [], out: new Float32Array(n * CHANNELS), time: 0 };
}

/** A gust from one end of the field to the other. */
export function blow(s: Sheet, dir: 1 | -1, amp: number, seed: number): void {
  s.gusts.push({ kind: "front", x: dir > 0 ? s.x0 : s.x1, y: 0, dir, speed: 560 + 140 * amp, width: 330, amp, age: 0, seed });
}

/** A gust that starts at a point and runs outwards. */
export function burst(s: Sheet, x: number, y: number, amp: number, seed: number): void {
  s.gusts.push({ kind: "ring", x, y, dir: 1, speed: 640, width: 210, amp, age: 0, seed });
  if (s.gusts.length > 5) s.gusts.shift();
}

/** The push of a gust `q` widths behind its front: it hits quickly and goes slowly. */
export function pushAt(q: number): number {
  return q < 0 ? Math.exp(-q * q * 26) : Math.exp(-q * 1.5) * (1 + 0.35 * Math.sin(q * 5.5) * q);
}

const live = (s: Sheet, g: Gust) => g.age * g.speed < (g.kind === "front" ? s.x1 - s.x0 : 1500) + g.width * 2.4;

export function stepSheet(s: Sheet, dt: number, hand: Hand | null, strength: number): void {
  s.time += dt;
  for (const g of s.gusts) g.age += dt;
  if (s.gusts.length) s.gusts = s.gusts.filter((g) => live(s, g));
  const steps = dt > 0.02 ? 2 : 1;
  const h = dt / steps;
  const dx = (s.x1 - s.x0) / (COLS - 1);
  const sink = 1 - Math.exp(-dt * 14);
  const rise = 1 - Math.exp(-dt * 1.5);
  const shove = hand ? clamp(hand.vx / 1500, -1, 1) * 0.55 : 0;
  for (let r = 0; r < ROWS; r++) {
    const v = r / (ROWS - 1);
    // A gust's front is ragged and carries thick and thin air along.
    const rags = s.gusts.map((g) => 46 * Math.sin(v * 5 + g.seed) + 26 * Math.sin(v * 12.5 + g.seed * 2.3));
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      const x = s.x0 + c * dx;
      const y = s.top[c] + v * (s.yBot - s.top[c]);
      let want = 0;
      for (let k = 0; k < rags.length; k++) {
        const g = s.gusts[k];
        const run = g.age * g.speed;
        if (g.kind === "front") {
          const along = (g.dir > 0 ? x - g.x : g.x - x) + rags[k];
          const q = (run - along) / g.width;
          if (q > -0.4 && q < 3) want += g.dir * g.amp * pushAt(q) * (0.72 + 0.4 * Math.sin(along * 0.017 - g.age * 2.2 + r * 1.2 + g.seed));
        } else {
          const ex = x - g.x;
          const ey = (y - g.y) * DEEP;
          const far = Math.sqrt(ex * ex + ey * ey);
          const q = (run - far - rags[k] * 0.5) / g.width;
          if (q > -0.4 && q < 3) want += (ex / (Math.abs(ex) + 34)) * g.amp * pushAt(q) * (1 / (1 + far / 620)) * (0.85 + 0.25 * Math.sin(far * 0.021 + r * 1.7 + g.seed));
        }
      }
      let away = 0;
      let down = 0;
      if (hand) {
        const ex = (x - hand.x) / hand.reach;
        const ey = ((y - hand.y) / hand.reach) * 1.5;
        const e2 = ex * ex + ey * ey;
        if (e2 < 5.5) {
          down = Math.exp(-e2);
          away = ((ex / (0.3 + Math.abs(ex))) * (hand.deep ? 1.25 : 0.95) + shove) * Math.sqrt(down);
        }
      }
      // The hand takes the stalks quickly; they rise again slowly and heavily, once a little too far.
      const held = down > 0.03;
      if (!held && !want && Math.abs(s.bend[i]) + Math.abs(s.rate[i]) + Math.abs(s.part[i]) + Math.abs(s.partRate[i]) + s.press[i] < 0.004) continue;
      const w = held ? 13 : hand?.deep ? 2.2 : 2.9;
      const drag = held ? 0.9 : 0.62;
      const own = s.own[i];
      for (let k = 0; k < steps; k++) {
        s.rate[i] += (own * own * (want * strength - s.bend[i]) - 0.4 * own * s.rate[i]) * h;
        s.bend[i] = clamp(s.bend[i] + s.rate[i] * h, -MAX_BEND, MAX_BEND);
        s.partRate[i] += (w * w * (away * strength - s.part[i]) - 2 * drag * w * s.partRate[i]) * h;
        s.part[i] = clamp(s.part[i] + s.partRate[i] * h, -1.3, 1.3);
      }
      s.press[i] += (down - s.press[i]) * (down > s.press[i] ? sink : rise);
      const o = i * CHANNELS;
      s.out[o] = s.bend[i];
      s.out[o + 1] = s.part[i];
      s.out[o + 2] = s.press[i];
      s.out[o + 3] = Math.min(1, Math.abs(s.bend[i]) * 1.15);
    }
  }
}

/** A shove at one spot (a bird leaves, a grab lets go). */
export function kick(s: Sheet, x: number, y: number, reach: number, rate: number): void {
  const dx = (s.x1 - s.x0) / (COLS - 1);
  for (let c = 0; c < COLS; c++) {
    const px = s.x0 + c * dx;
    if (Math.abs(px - x) > reach * 2.5) continue;
    const top = ridge(px, s.drop);
    for (let r = 0; r < ROWS; r++) {
      const ex = (px - x) / reach;
      const ey = ((top + (r / (ROWS - 1)) * (s.yBot - top) - y) / reach) * 1.5;
      s.rate[r * COLS + c] += rate * (ex >= 0 ? 1 : -1) * Math.exp(-(ex * ex + ey * ey));
    }
  }
}

/** The bend at a spot (for what flies in the same wind). */
export function windAt(s: Sheet, x: number, y: number): number {
  const c = clamp(Math.round(((x - s.x0) / (s.x1 - s.x0)) * (COLS - 1)), 0, COLS - 1);
  const top = ridge(x, s.drop);
  const r = clamp(Math.round(((y - top) / (s.yBot - top)) * (ROWS - 1)), 0, ROWS - 1);
  return s.bend[r * COLS + c];
}

/** Nothing blows and nothing swings any more: the loop may sleep. A resting hand keeps its gap open. */
export function isCalm(s: Sheet): boolean {
  if (s.gusts.length) return false;
  for (let i = 0; i < s.bend.length; i++) {
    if (Math.abs(s.rate[i]) > 0.05 || Math.abs(s.bend[i]) > 0.011 || Math.abs(s.partRate[i]) > 0.03) return false;
  }
  return true;
}

/** Reduced motion: a gust halfway through, held. */
export function composeStill(s: Sheet): void {
  blow(s, -1, 0.5, 1.7);
  for (let t = 0; t < 1.7; t += 1 / 60) stepSheet(s, 1 / 60, null, 1);
  s.gusts = [];
}
