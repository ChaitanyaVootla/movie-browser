import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface ChainedDoorsParams {
  /** Size of the doors, 1 = about a third of the hero's height. */
  size: number;
  /** Average seconds between two nudges from the inside. */
  nudge: number;
  /** How many flies. */
  flies: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  nudge: { default: 7, min: 2, max: 60 },
  flies: { default: 5, min: 0, max: 9 },
} satisfies ParamSpec<keyof ChainedDoorsParams>;
export const CHAINED_DOORS_DEFAULTS: ChainedDoorsParams = defaultsOf(SPEC);
export const parseChainedDoorsParams = (p?: SkinParams): ChainedDoorsParams => parseNumbers(SPEC, p);
