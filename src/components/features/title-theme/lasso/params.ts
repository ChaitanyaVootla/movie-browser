import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface LassoParams {
  /** Rope thickness multiplier. */
  size: number;
  /** How much longer the rope is than the way it spans [share]. */
  slack: number;
  /** Height of the logo's capitals as a share of its width: the post the rope is tied to. */
  cap: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  slack: { default: 0.3, min: 0.05, max: 0.7 },
  cap: { default: 0.056, min: 0.02, max: 0.4 },
} satisfies ParamSpec<keyof LassoParams>;
export const LASSO_DEFAULTS: LassoParams = defaultsOf(SPEC);
export const parseLassoParams = (p: SkinParams): LassoParams => parseNumbers(SPEC, p);
