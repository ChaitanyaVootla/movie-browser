import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface EraTvParams {
  /** Size, 1 = as placed. */
  size: number;
  /** The set it starts as: 0 fifties, 1 sixties, 2 seventies, 3 eighties. */
  era: number;
  /** Seconds before it changes decade by itself. */
  every: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  era: { default: 0, min: 0, max: 3, int: true },
  every: { default: 16, min: 6, max: 120 },
} satisfies ParamSpec<keyof EraTvParams>;
export const ERA_TV_DEFAULTS: EraTvParams = defaultsOf(SPEC);
export const parseEraTvParams = (p: SkinParams): EraTvParams => parseNumbers(SPEC, p);
