import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface OceanHeartParams {
  /** Size multiplier. */
  size: number;
  /** Seconds between the drafts that stir it. */
  draft: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  draft: { default: 15, min: 4, max: 60 },
} satisfies ParamSpec<keyof OceanHeartParams>;
export const OCEAN_HEART_DEFAULTS: OceanHeartParams = defaultsOf(SPEC);
export const parseOceanHeartParams = (p: SkinParams): OceanHeartParams => parseNumbers(SPEC, p);
