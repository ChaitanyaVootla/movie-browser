/** What a title look may set for the towers. */
import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** How far the pointer leans you over the edge, 1 = as tuned. */
  lean: { default: 1, min: 0.3, max: 1.4 },
  /** Seconds between two small leans of its own, on average. */
  every: { default: 17, min: 6, max: 90 },
  /** How busy the streets are, 1 = as tuned. */
  traffic: { default: 1, min: 0, max: 1.5 },
} as const;

export type LetterTowersParams = { [K in keyof typeof SPEC]: number };
export const DEFAULTS: LetterTowersParams = defaultsOf(SPEC);
export const parseLetterTowersParams = (params?: SkinParams): LetterTowersParams => parseNumbers(SPEC, params);
