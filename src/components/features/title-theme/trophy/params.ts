import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface TrophyParams {
  /** Size of the cup, 1 = about 36% of the hero's height. */
  size: number;
  /** Average seconds between two turns of the police light. */
  police: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.3 },
  police: { default: 13, min: 5, max: 60 },
} satisfies ParamSpec<keyof TrophyParams>;
export const TROPHY_DEFAULTS: TrophyParams = defaultsOf(SPEC);
export const parseTrophyParams = (p?: SkinParams): TrophyParams => parseNumbers(SPEC, p);
