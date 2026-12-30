/** Authored params of the letter-wheels skin, clamped. */
import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** Seconds between the small events of a resting wall, about. */
  every: { default: 13, min: 6, max: 60 },
  /** How bright the lamps behind the title's letters burn. */
  lamp: { default: 1, min: 0.6, max: 1.4 },
} as const;

export type LetterWheelsParams = { [K in keyof typeof SPEC]: number };
export const LETTER_WHEELS_DEFAULTS: LetterWheelsParams = defaultsOf(SPEC);
export const parseLetterWheelsParams = (params: SkinParams): LetterWheelsParams => parseNumbers(SPEC, params);
