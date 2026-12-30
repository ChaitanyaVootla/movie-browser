/** What happens when (pure): the opening, the clicks, the third go. Seconds. */
import { CURTAIN_S, SLIDE_S } from "./pour";

/** After the heavy drip has begun: when the one thin cut opens, how long it is held. */
export const OPENING = { cut: 3.1, hold: 1 } as const;

/** The third go: a beat of silence, eight cuts in time, then the black lets go. */
export const THIRD = {
  /** The seven between the letters. */
  cuts: [0.42, 0.54, 0.66, 0.78, 0.9, 1.02, 1.14],
  /** The long one through all of it. */
  long: 1.5,
  slide: 2.2,
  bare: 2.2 + SLIDE_S,
  curtain: 2.2 + SLIDE_S + 2,
  end: 2.2 + SLIDE_S + 2 + CURTAIN_S,
} as const;

export type Phase = "cuts" | "slide" | "bare" | "curtain" | "over";

export function phaseAt(t: number): Phase {
  if (t < THIRD.slide) return "cuts";
  if (t < THIRD.bare) return "slide";
  if (t < THIRD.curtain) return "bare";
  return t < THIRD.end ? "curtain" : "over";
}

/** Clicks go round in threes. */
export const goOf = (clicks: number): 1 | 2 | 3 => ((((clicks - 1) % 3) + 3) % 3 + 1) as 1 | 2 | 3;

/** How a hole made by a drop grows (0..1), `t` seconds after it hit. */
export const CROWN_S = 0.17;
export const crownAt = (t: number): number => 1 - (1 - Math.min(1, Math.max(0, t / CROWN_S))) ** 2.2;

/** Too much lies open: it hurries to close. `open` and `most` in px². */
export const hurryOf = (open: number, most: number): number => 1 + 1.6 * Math.max(0, Math.min(1.5, open / most - 0.6));
