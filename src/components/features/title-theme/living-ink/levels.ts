/**
 * How high the ink stands, column by column: the wet ink, the stain it leaves in the paper (which is
 * drawn back into the ink after it, never faded), ripples, and how hard the letter rings.
 */
import type { Letter } from "./climb";
import { BINS, clamp01, GRID, PAD } from "./space";

/** Below this level even the feet are dry. */
export const DRY = -14;
/** The stain runs this far ahead of the wet ink. */
const SOAK = 7;

export interface Levels {
  wet: Float32Array;
  goal: Float32Array;
  stain: Float32Array;
  ripple: Float32Array;
  ring: Float32Array;
  /** wet, stain, ripple, ring per column, for the shader. */
  data: Float32Array;
  /** The letter each column belongs to. */
  letterOf: Int8Array;
  /** 1 = the ink is torn off at once instead of running back. */
  torn: Float32Array;
}

const xOf = (bin: number) => ((bin + 0.5) / BINS) * GRID.w - PAD;
export const binOf = (x: number) => Math.max(0, Math.min(BINS - 1, Math.floor(((x + PAD) / GRID.w) * BINS)));

export function createLevels(letters: readonly Letter[]): Levels {
  const make = (v = 0) => new Float32Array(BINS).fill(v);
  const letterOf = new Int8Array(BINS);
  for (let i = 0; i < BINS; i++) {
    let k = 0;
    while (k < letters.length - 1 && xOf(i) > (letters[k].x1 + letters[k + 1].x0) / 2) k++;
    letterOf[i] = k;
  }
  return { wet: make(DRY), goal: make(DRY), stain: make(DRY), ripple: make(), ring: make(), torn: make(), data: new Float32Array(BINS * 4), letterOf };
}

/** Sets where a letter's ink wants to stand. */
export function setGoal(l: Levels, letter: number, level: number): void {
  for (let i = 0; i < BINS; i++) if (l.letterOf[i] === letter) l.goal[i] = level;
}
export function tearOff(l: Levels, letter: number, ring: number): void {
  for (let i = 0; i < BINS; i++) {
    if (l.letterOf[i] !== letter) continue;
    l.goal[i] = DRY;
    l.torn[i] = 1;
    l.ring[i] = Math.max(l.ring[i], ring);
  }
}
/** Something landed at x, or the letter was knocked: the surface shivers there. */
export function disturb(l: Levels, x: number, amount: number, reach = 22): void {
  for (let i = 0; i < BINS; i++) {
    const d = (xOf(i) - x) / reach;
    l.ripple[i] = Math.min(1.6, l.ripple[i] + amount * Math.exp(-d * d));
  }
}

/** One step. Returns true while any of it moves. `hurry` > 1 climbs faster. */
export function stepLevels(l: Levels, dt: number, hurry = 1): boolean {
  let moving = false;
  for (let i = 0; i < BINS; i++) {
    const gap = l.goal[i] - l.wet[i];
    if (l.torn[i] > 0) {
      l.wet[i] += gap * Math.min(1, dt * 26);
      if (gap > -1) l.torn[i] = 0;
    } else if (gap !== 0) {
      // Climbing has to work against its own weight; running back does not.
      const most = gap > 0 ? 58 * hurry : 120;
      const step = Math.max(-most, Math.min(most, gap * (gap > 0 ? 2.6 * hurry : 3.4))) * dt;
      l.wet[i] = Math.abs(gap) < 0.12 ? l.goal[i] : l.wet[i] + step;
    }
    const soaked = l.wet[i] <= DRY + 0.5 ? DRY : l.wet[i] + SOAK;
    const s = soaked - l.stain[i];
    if (s > 0) l.stain[i] += s * Math.min(1, dt * 3.2);
    else l.stain[i] = Math.max(soaked, l.stain[i] - (26 + Math.abs(s) * 2) * dt);
    l.ripple[i] *= Math.exp(-dt * 2.6);
    l.ring[i] *= Math.exp(-dt * 3.4);
    if (l.ripple[i] < 0.02) l.ripple[i] = 0;
    if (l.ring[i] < 0.02) l.ring[i] = 0;
    if (l.wet[i] !== l.goal[i] || Math.abs(soaked - l.stain[i]) > 0.15 || l.ripple[i] || l.ring[i]) moving = true;
  }
  return moving;
}

/** Everything at rest at once (reduced motion, first picture). */
export function settleLevels(l: Levels): void {
  l.wet.set(l.goal);
  for (let i = 0; i < BINS; i++) l.stain[i] = l.goal[i] <= DRY + 0.5 ? DRY : l.goal[i] + SOAK;
  l.ripple.fill(0);
  l.ring.fill(0);
  l.torn.fill(0);
}

/** The shader's copy; neighbouring columns share their level a little so no step shows between letters. */
export function packLevels(l: Levels): Float32Array {
  for (let i = 0; i < BINS; i++) {
    const [a, b] = [Math.max(0, i - 1), Math.min(BINS - 1, i + 1)];
    l.data[i * 4] = (l.wet[a] + 4 * l.wet[i] + l.wet[b]) / 6;
    l.data[i * 4 + 1] = (l.stain[a] + 4 * l.stain[i] + l.stain[b]) / 6;
    l.data[i * 4 + 2] = l.ripple[i];
    l.data[i * 4 + 3] = clamp01(l.ring[i]);
  }
  return l.data;
}
