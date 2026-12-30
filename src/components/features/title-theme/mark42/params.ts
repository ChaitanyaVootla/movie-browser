import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface Mark42Params {
  /** Size multiplier. */
  size: number;
  /** Seconds between a badly seated plate lifting and re-seating. */
  tick: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  tick: { default: 6.5, min: 3, max: 30 },
} satisfies ParamSpec<keyof Mark42Params>;
export const MARK42_DEFAULTS: Mark42Params = defaultsOf(SPEC);
export const parseMark42Params = (p: SkinParams): Mark42Params => parseNumbers(SPEC, p);
