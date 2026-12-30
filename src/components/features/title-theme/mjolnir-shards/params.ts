import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface ShardsParams {
  /** Size multiplier. */
  size: number;
  /** Mean seconds between arcs at rest. */
  every: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  every: { default: 5.5, min: 1.5, max: 20 },
} satisfies ParamSpec<keyof ShardsParams>;
export const SHARDS_DEFAULTS: ShardsParams = defaultsOf(SPEC);
export const parseShardsParams = (p: SkinParams): ShardsParams => parseNumbers(SPEC, p);
