import type { SkinParams } from "../skin-params";
import { defaultsOf, parseNumbers } from "../kit";

const SPEC = {
  /** Seconds after it is ready until the sun tries to rise by itself; 0 = never. */
  first: { default: 3, min: 0, max: 20 },
  /** The sun's radius, as a share of the picture's width. */
  size: { default: 0.104, min: 0.05, max: 0.16 },
} as const;

export type PrideSunriseParams = { [K in keyof typeof SPEC]: number };
export const PRIDE_SUNRISE_DEFAULTS: PrideSunriseParams = defaultsOf(SPEC);
export const parsePrideSunriseParams = (params: SkinParams): PrideSunriseParams => parseNumbers(SPEC, params);
