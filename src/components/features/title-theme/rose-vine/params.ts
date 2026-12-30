/** Authored params of the rose-vine skin, clamped. */
import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** Seconds between the small events of a resting branch, about. */
  every: { default: 15, min: 7, max: 90 },
} as const;

export type RoseVineParams = { [K in keyof typeof SPEC]: number };
export const ROSE_VINE_DEFAULTS: RoseVineParams = defaultsOf(SPEC);
export const parseRoseVineParams = (params: SkinParams): RoseVineParams => parseNumbers(SPEC, params);
