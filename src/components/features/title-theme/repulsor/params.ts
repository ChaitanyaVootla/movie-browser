import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface RepulsorParams {
  /** Size multiplier. */
  size: number;
  /** Mean seconds between flickers of the fight's light on the metal at rest. */
  tick: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  tick: { default: 7, min: 3, max: 30 },
} satisfies ParamSpec<keyof RepulsorParams>;
export const REPULSOR_DEFAULTS: RepulsorParams = defaultsOf(SPEC);
export const parseRepulsorParams = (p: SkinParams): RepulsorParams => parseNumbers(SPEC, p);
