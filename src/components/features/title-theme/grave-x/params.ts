import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface GraveXParams {
  /** Size multiplier. */
  size: number;
  /** Seconds it stays an X. */
  stay: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  stay: { default: 6, min: 2, max: 20 },
} satisfies ParamSpec<keyof GraveXParams>;
export const GRAVE_X_DEFAULTS: GraveXParams = defaultsOf(SPEC);
export const parseGraveXParams = (p: SkinParams): GraveXParams => parseNumbers(SPEC, p);
