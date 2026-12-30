import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface GoSignParams {
  /** Size multiplier. */
  size: number;
  /** Seconds between the sheets of newspaper that blow past, 0 = none. */
  paper: number;
  /** One twirl in this many slips. */
  slip: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  paper: { default: 17, min: 0, max: 120 },
  slip: { default: 4, min: 1, max: 50 },
} satisfies ParamSpec<keyof GoSignParams>;
export const GO_SIGN_DEFAULTS: GoSignParams = defaultsOf(SPEC);
export const parseGoSignParams = (p: SkinParams): GoSignParams => parseNumbers(SPEC, p);
