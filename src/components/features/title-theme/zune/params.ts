import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface ZuneParams {
  /** Size multiplier. */
  size: number;
  /** Seconds of rest between two drifts. */
  drift: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  drift: { default: 5, min: 2, max: 20 },
} satisfies ParamSpec<keyof ZuneParams>;
export const ZUNE_DEFAULTS: ZuneParams = defaultsOf(SPEC);
export const parseZuneParams = (p: SkinParams): ZuneParams => parseNumbers(SPEC, p);
