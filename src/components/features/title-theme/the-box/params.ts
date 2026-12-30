import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface BoxParams {
  /** Size multiplier. */
  size: number;
  /** Seconds between raindrops that land on it. */
  drops: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  drops: { default: 2.4, min: 1, max: 20 },
} satisfies ParamSpec<keyof BoxParams>;
export const BOX_DEFAULTS: BoxParams = defaultsOf(SPEC);
export const parseBoxParams = (p: SkinParams): BoxParams => parseNumbers(SPEC, p);
