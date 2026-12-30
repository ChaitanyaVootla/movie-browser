import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface DoofGuitarParams {
  /** Size multiplier. */
  size: number;
  /** Seconds of calm between gusts, on average. */
  gust: number;
  /** Seconds between two riffs it plays by itself, on average; 0 = only when asked. */
  alone: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  gust: { default: 6, min: 1, max: 60 },
  alone: { default: 9, min: 0, max: 120 },
} satisfies ParamSpec<keyof DoofGuitarParams>;
export const DOOF_GUITAR_DEFAULTS: DoofGuitarParams = defaultsOf(SPEC);
export const parseDoofGuitarParams = (p: SkinParams): DoofGuitarParams => parseNumbers(SPEC, p);
