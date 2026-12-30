import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface PostItParams {
  /** Size multiplier. */
  size: number;
  /** Seconds between draughts that lift the paper. */
  draught: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  draught: { default: 7, min: 3, max: 30 },
} satisfies ParamSpec<keyof PostItParams>;
export const POST_IT_DEFAULTS: PostItParams = defaultsOf(SPEC);
export const parsePostItParams = (p: SkinParams): PostItParams => parseNumbers(SPEC, p);
