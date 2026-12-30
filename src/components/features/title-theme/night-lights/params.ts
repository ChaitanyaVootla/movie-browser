/** Authored params of the night-lights skin, clamped. */
import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** How large the lamps are, 1 = a near one is about a sixth of the hero's height. */
  size: { default: 1, min: 0.6, max: 1.4 },
  /** How rough the lake is while no wind blows. */
  swell: { default: 1, min: 0, max: 2 },
  /** Seconds between two breaths of wind that come by themselves, about. */
  every: { default: 17, min: 5, max: 40 },
} as const;

export type NightLightsParams = { [K in keyof typeof SPEC]: number };
export const NIGHT_LIGHTS_DEFAULTS: NightLightsParams = defaultsOf(SPEC);
export const parseNightLightsParams = (params: SkinParams): NightLightsParams => parseNumbers(SPEC, params);
