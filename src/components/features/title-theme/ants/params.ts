import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface AntsParams {
  /** Size multiplier of one ant. */
  size: number;
  /** How busy the trail is (multiplies the number of ants). */
  crowd: number;
}
const SPEC = {
  size: { default: 1, min: 0.7, max: 1.4 },
  crowd: { default: 1, min: 0.4, max: 1.6 },
} satisfies ParamSpec<keyof AntsParams>;
export const ANTS_DEFAULTS: AntsParams = defaultsOf(SPEC);
export const parseAntsParams = (p: SkinParams): AntsParams => parseNumbers(SPEC, p);
