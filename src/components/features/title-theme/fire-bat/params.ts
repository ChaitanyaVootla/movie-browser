import type { SkinParams } from "../skin-params";
import { defaultsOf, parseNumbers } from "../kit";

const SPEC = {
  /** Seconds between two sparks that run along the trail by themselves, about; 0 = never. */
  sparks: { default: 6.5, min: 0, max: 60 },
  /** Untouched for this long (seconds on screen), a spark gets all the way, once; 0 = never. */
  alone: { default: 45, min: 0, max: 600 },
} as const;

export type FireBatParams = { [K in keyof typeof SPEC]: number };
export const FIRE_BAT_DEFAULTS: FireBatParams = defaultsOf(SPEC);
export const parseFireBatParams = (params: SkinParams): FireBatParams => parseNumbers(SPEC, params);
