import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface WingParams {
  /** Size multiplier. */
  size: number;
  /** Mean seconds between small shrugs. */
  shrug: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  shrug: { default: 14, min: 4, max: 90 },
} satisfies ParamSpec<keyof WingParams>;
export const WING_DEFAULTS: WingParams = defaultsOf(SPEC);
export const parseWingParams = (p: SkinParams): WingParams => parseNumbers(SPEC, p);
