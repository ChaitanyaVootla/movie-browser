import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface GyrosphereParams {
  /** Size multiplier. */
  size: number;
  /** Mean seconds between drops running down the glass. */
  drop: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  drop: { default: 8, min: 2, max: 60 },
} satisfies ParamSpec<keyof GyrosphereParams>;
export const GYROSPHERE_DEFAULTS: GyrosphereParams = defaultsOf(SPEC);
export const parseGyrosphereParams = (p: SkinParams): GyrosphereParams => parseNumbers(SPEC, p);
