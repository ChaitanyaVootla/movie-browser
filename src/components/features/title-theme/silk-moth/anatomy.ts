/** The moth's build in shares of a fore wing's length; axes of a part: right, up (its back), forward. Our own species. */
import type { V3 } from "./vec";

export const THORAX = { half: [0.108, 0.1, 0.15] as V3 };
export const HEAD = { at: [0, -0.012, 0.165] as V3, half: [0.056, 0.05, 0.055] as V3 };
/** Five rings, front to back: how thick each is. They telescope as it breathes. */
export const RINGS = [0.094, 0.102, 0.097, 0.081, 0.055] as const;
export const RING_LONG = 0.078;
export const WAIST: V3 = [0, -0.012, -0.105];
/** Wing hinges, right side: fore, hind. */
export const HINGES: readonly V3[] = [[0.062, 0.055, 0.055], [0.066, 0.044, -0.045]];
export const FEELER = { at: [0.028, 0.03, 0.045] as V3, long: 0.33, parts: 3 };

/** Fore, middle, hind: where the leg leaves the body and how long thigh, shin and foot are. */
export const LEGS = [
  { hip: [0.05, -0.062, 0.095] as V3, thigh: 0.22, shin: 0.215, foot: 0.14 },
  { hip: [0.062, -0.07, 0.015] as V3, thigh: 0.245, shin: 0.26, foot: 0.16 },
  { hip: [0.055, -0.066, -0.06] as V3, thigh: 0.25, shin: 0.3, foot: 0.18 },
] as const;

// Bones, in the order they are sent.
export const B_THORAX = 0;
export const B_HEAD = 1;
export const B_RING = 2;
export const B_FEELER = B_RING + RINGS.length;
export const B_LEG = B_FEELER + 2 * FEELER.parts;
export const BONES = B_LEG + 6 * 3;
/** Leg i: 0..5 = fore left, fore right, middle left, ... Even = left. */
export const legPair = (i: number): number => i >> 1;
export const legSide = (i: number): number => (i & 1 ? 1 : -1);
