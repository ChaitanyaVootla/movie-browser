import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface HarleyBatParams {
  /** Size multiplier. */
  size: number;
  /** How far it leans on the letter, degrees. */
  lean: number;
  /** The letters' baseline above the bottom of the logo's ink, share of the ink's height (a tail hangs below it). */
  floor: number;
  /** Strength of the pink and blue smoke, 0 = none. */
  smoke: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  lean: { default: 20, min: 8, max: 35 },
  floor: { default: 0.09, min: 0, max: 0.4 },
  smoke: { default: 1, min: 0, max: 2 },
} satisfies ParamSpec<keyof HarleyBatParams>;
export const HARLEY_BAT_DEFAULTS: HarleyBatParams = defaultsOf(SPEC);
export const parseHarleyBatParams = (p: SkinParams): HarleyBatParams => parseNumbers(SPEC, p);
