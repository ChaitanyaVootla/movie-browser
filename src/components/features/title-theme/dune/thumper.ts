/**
 * The worm's pass when nobody is scrolling, as a timeline: three thumps (the
 * film's thumper: the sand shivers on a steady beat and the worm answers),
 * the run in under the surface, then the breach, the arc and the dive.
 *
 * Pure: time in, the worm's place and the thumps due out.
 */

/** When each thump lands, ms into the pass, and how hard (the last is the loudest). */
export const THUMPS_MS = [0, 620, 1240] as const;
export const THUMP_POWER = [0.5, 0.75, 1] as const;
/** The worm starts in, under the sand. */
export const APPROACH_AT_MS = 1700;
export const APPROACH_MS = 1300;
/** Head out of the sand to tail gone. */
export const CROSS_MS = 6200;
export const PASS_MS = APPROACH_AT_MS + APPROACH_MS + CROSS_MS;

export interface PassState {
  /** The worm's place along its crossing: `from` (under the sand, off the patch) to 1. */
  t: number;
  /** How many thumps have landed by now. */
  thumps: number;
  done: boolean;
}

/**
 * The pass `elapsed` ms in. `from` is the worm's place at the start of its run
 * in (0 or a little under: the head off the floor's end, under the sand).
 */
export function passAt(elapsed: number, from: number): PassState {
  let thumps = 0;
  for (const at of THUMPS_MS) if (elapsed >= at) thumps += 1;
  if (elapsed < APPROACH_AT_MS) return { t: from, thumps, done: false };
  const run = elapsed - APPROACH_AT_MS;
  if (run < APPROACH_MS) {
    // Gathering speed under the sand.
    const u = run / APPROACH_MS;
    return { t: from * (1 - Math.pow(u, 1.4)), thumps, done: false };
  }
  const u = Math.min(1, (run - APPROACH_MS) / CROSS_MS);
  // Out of the sand fast, slower over the top and into the dive.
  const t = 0.7 * u + 0.3 * (1 - Math.pow(1 - u, 2.4));
  return { t, thumps, done: u >= 1 };
}
