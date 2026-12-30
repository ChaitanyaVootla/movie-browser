import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface BeastCaseParams {
  /** Size multiplier of the case (and of what lives in it). */
  size: number;
  /** Hairs of the Niffler's coat on a desktop screen (phones draw half). */
  hairs: number;
  /** Seconds from ready to the first thing that tries the lid; 0 = only when it is played with. */
  first: number;
}
const SPEC = {
  size: { default: 1, min: 0.7, max: 1.3 },
  hairs: { default: 14000, min: 2000, max: 20000, int: true },
  first: { default: 2.6, min: 0, max: 20 },
} satisfies ParamSpec<keyof BeastCaseParams>;
export const BEAST_CASE_DEFAULTS: BeastCaseParams = defaultsOf(SPEC);
export const parseBeastCaseParams = (p: SkinParams): BeastCaseParams => parseNumbers(SPEC, p);
