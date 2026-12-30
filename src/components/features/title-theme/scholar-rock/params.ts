import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface ScholarRockParams {
  /** Size multiplier. */
  size: number;
  /** How high the flood comes, 1 = over the stand and a hand up the rock. */
  flood: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  flood: { default: 1, min: 0.7, max: 1.25 },
} satisfies ParamSpec<keyof ScholarRockParams>;
export const SCHOLAR_ROCK_DEFAULTS: ScholarRockParams = defaultsOf(SPEC);
export const parseScholarRockParams = (p: SkinParams): ScholarRockParams => parseNumbers(SPEC, p);
