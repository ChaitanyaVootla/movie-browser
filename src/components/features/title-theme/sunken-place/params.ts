import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface SunkenPlaceParams {
  /** Seconds after it is ready until the spoon first moves by itself; 0 = never. */
  invite: number;
}
const SPEC = { invite: { default: 2.6, min: 0, max: 30 } } satisfies ParamSpec<keyof SunkenPlaceParams>;
export const SUNKEN_PLACE_DEFAULTS: SunkenPlaceParams = defaultsOf(SPEC);
export const parseSunkenPlaceParams = (p: SkinParams): SunkenPlaceParams => parseNumbers(SPEC, p);
