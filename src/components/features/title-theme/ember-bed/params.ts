/** Authored params of the ember-bed skin, clamped. */
import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** How large the fire is, 1 = its bed is about an eleventh of a desktop hero's width. */
  size: { default: 1, min: 0.6, max: 1.4 },
  /** How hard it snows and blows. */
  storm: { default: 1, min: 0, max: 1.8 },
  /** Seconds between two gusts that the storm sends by itself, about. */
  every: { default: 15, min: 6, max: 60 },
} as const;

export type EmberBedParams = { [K in keyof typeof SPEC]: number };
export const EMBER_BED_DEFAULTS: EmberBedParams = defaultsOf(SPEC);
export const parseEmberBedParams = (params: SkinParams): EmberBedParams => parseNumbers(SPEC, params);
