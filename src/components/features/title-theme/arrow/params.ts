import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface ArrowParams {
  /** Size multiplier. */
  size: number;
  /** Seconds between two silver parachutes. */
  gift: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  gift: { default: 34, min: 12, max: 240 },
} satisfies ParamSpec<keyof ArrowParams>;
export const ARROW_DEFAULTS: ArrowParams = defaultsOf(SPEC);
export const parseArrowParams = (p: SkinParams): ArrowParams => parseNumbers(SPEC, p);
