/**
 * The sand floor the worm breaks through, as a row of columns: where the
 * surface rests (`base`), how far the worm's passing has piled it up or dug it
 * out (`lift`, lasting), and the mound riding over a body just under the
 * surface this frame (`wave`). The drift's grains follow `lift + wave`
 * (`stepSet`), thrown sand lands on `surf` and adds to `lift` where it falls,
 * and slopes steeper than sand can hold slide until they can.
 *
 * Canvas space (CSS px), y down: a higher surface is a smaller y, so the
 * surface is `base - lift - wave`.
 */

import type { Ground } from "./grains";

/** Column width, px. */
export const FLOOR_BIN = 3;
/** The steepest slope loose sand holds (rise over run). */
const REPOSE = 0.42;

export interface Floor extends Ground {
  /** The resting surface, per column. */
  base: Float32Array;
  /** The surface this frame: `base - lift - wave`. */
  surf: Float32Array;
  /** Bounds for `lift`: how deep a crater and how tall a pile may get. */
  minLift: number;
  maxLift: number;
}

export function createFloor(
  left: number,
  width: number,
  baseAt: (x: number) => number,
  minLift: number,
  maxLift: number
): Floor {
  const cols = Math.max(1, Math.ceil(width / FLOOR_BIN));
  const base = new Float32Array(cols);
  for (let c = 0; c < cols; c += 1) base[c] = baseAt(left + (c + 0.5) * FLOOR_BIN);
  return {
    left,
    bin: FLOOR_BIN,
    cols,
    base,
    lift: new Float32Array(cols),
    wave: new Float32Array(cols),
    surf: Float32Array.from(base),
    minLift,
    maxLift,
  };
}

/** The column under `x`, or -1 off the floor. */
export function columnAt(floor: Floor, x: number): number {
  const col = Math.floor((x - floor.left) / floor.bin);
  return col >= 0 && col < floor.cols ? col : -1;
}

/** The ground (without this frame's wave) under `x`; off the floor, its nearest end. */
export function groundAt(floor: Floor, x: number): number {
  let col = Math.floor((x - floor.left) / floor.bin);
  if (col < 0) col = 0;
  else if (col >= floor.cols) col = floor.cols - 1;
  return floor.base[col] - floor.lift[col];
}

/** Pile up (or, negative, dig out) a rounded heap `amount` px high around `x`. */
export function addLift(floor: Floor, x: number, amount: number, halfWidth: number) {
  const from = Math.max(0, Math.floor((x - halfWidth - floor.left) / floor.bin));
  const to = Math.min(floor.cols - 1, Math.ceil((x + halfWidth - floor.left) / floor.bin));
  for (let c = from; c <= to; c += 1) {
    const d = (floor.left + (c + 0.5) * floor.bin - x) / halfWidth;
    if (d <= -1 || d >= 1) continue;
    const next = floor.lift[c] + amount * 0.5 * (1 + Math.cos(Math.PI * d));
    floor.lift[c] = next < floor.minLift ? floor.minLift : next > floor.maxLift ? floor.maxLift : next;
  }
}

/** One grain's worth of sand landing in a column. */
export function deposit(floor: Floor, col: number, amount: number) {
  const next = floor.lift[col] + amount;
  floor.lift[col] = next > floor.maxLift ? floor.maxLift : next < floor.minLift ? floor.minLift : next;
}

export function clearWave(floor: Floor) {
  floor.wave.fill(0);
}

/**
 * The mound over something moving just under the surface: `amp` px at `x`,
 * steeper on the side it is heading (`lean` 1 or -1). Mounds do not stack.
 */
export function addWave(floor: Floor, x: number, amp: number, halfWidth: number, lean: number) {
  const from = Math.max(0, Math.floor((x - halfWidth * 1.4 - floor.left) / floor.bin));
  const to = Math.min(floor.cols - 1, Math.ceil((x + halfWidth * 1.4 - floor.left) / floor.bin));
  for (let c = from; c <= to; c += 1) {
    const offset = floor.left + (c + 0.5) * floor.bin - x;
    // Short in front, long behind.
    const d = offset / (halfWidth * (offset * lean > 0 ? 0.6 : 1.4));
    if (d <= -1 || d >= 1) continue;
    const h = amp * 0.5 * (1 + Math.cos(Math.PI * d));
    if (h > floor.wave[c]) floor.wave[c] = h;
  }
}

/**
 * Let sand slide: wherever the piled sand is steeper than it can hold, move
 * some downhill (nothing is lost). Returns the most any column changed.
 */
export function relaxFloor(floor: Floor): number {
  const { lift, cols, bin } = floor;
  const hold = REPOSE * bin;
  let most = 0;
  for (let c = 0; c < cols - 1; c += 1) {
    const d = lift[c] - lift[c + 1];
    const over = d > hold ? d - hold : d < -hold ? d + hold : 0;
    if (over === 0) continue;
    const move = over * 0.3;
    lift[c] -= move;
    lift[c + 1] += move;
    const size = move < 0 ? -move : move;
    if (size > most) most = size;
  }
  // And loose sand rounds off: no sharp crests or notches are left standing.
  let prev = lift[0];
  for (let c = 1; c < cols - 1; c += 1) {
    const here = lift[c];
    lift[c] = here + 0.06 * ((prev + lift[c + 1]) * 0.5 - here);
    prev = here;
  }
  return most;
}

/** The wind slowly takes the worm's marks back: `keep` just under 1, per frame. */
export function fadeLift(floor: Floor, keep: number) {
  const { lift, cols } = floor;
  for (let c = 0; c < cols; c += 1) lift[c] *= keep;
}

/** Bring `surf` up to date. Call once a frame, after the lift and wave are set. */
export function composeSurface(floor: Floor) {
  const { base, lift, wave, surf, cols } = floor;
  for (let c = 0; c < cols; c += 1) surf[c] = base[c] - lift[c] - wave[c];
}

/** True when the floor differs from its resting shape. */
export function reshaped(floor: Floor): boolean {
  const { lift, cols } = floor;
  for (let c = 0; c < cols; c += 1) if (lift[c] > 0.05 || lift[c] < -0.05) return true;
  return false;
}
