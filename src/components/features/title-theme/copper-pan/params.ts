import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** Seconds after it has come in until the pan gives itself its first jerk. */
  first: { default: 1.3, min: 0.3, max: 20 },
  /** Seconds between two wisps of steam, on average. */
  every: { default: 11, min: 4, max: 60 },
  /** How hard a click flicks the wrist. */
  flick: { default: 1, min: 0.6, max: 1.3 },
};

export type CopperPanParams = { [K in keyof typeof SPEC]: number };
export const COPPER_PAN_DEFAULTS: CopperPanParams = defaultsOf(SPEC);
export const parseCopperPanParams = (params?: SkinParams): CopperPanParams => parseNumbers(SPEC, params);
