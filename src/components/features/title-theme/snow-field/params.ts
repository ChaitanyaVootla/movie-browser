/** Authored params of the snow-field skin, clamped. */
import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** How deep a hand ploughs. */
  depth: { default: 1, min: 0.6, max: 1.4 },
  /** How hard the blizzard drives. */
  wind: { default: 1, min: 0.5, max: 1.4 },
  /** Seconds between the gusts of a resting field, about. */
  every: { default: 15, min: 8, max: 60 },
} as const;

export type SnowFieldParams = { [K in keyof typeof SPEC]: number };
export const SNOW_FIELD_DEFAULTS: SnowFieldParams = defaultsOf(SPEC);
export const parseSnowFieldParams = (params: SkinParams): SnowFieldParams => parseNumbers(SPEC, params);
