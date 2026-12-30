/** Authored params of the match-field skin, clamped. */
import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** Size of a match, 1 = about a fifth of a desktop hero's height beside the title. */
  size: { default: 1, min: 0.7, max: 1.4 },
  /** How close they stand, 1 = a crowd. */
  crowd: { default: 1, min: 0.6, max: 1.3 },
  /** Seconds between two things the field does by itself, about. */
  every: { default: 17, min: 8, max: 60 },
} as const;

export type MatchFieldParams = { [K in keyof typeof SPEC]: number };
export const MATCH_FIELD_DEFAULTS: MatchFieldParams = defaultsOf(SPEC);
export const parseMatchFieldParams = (params: SkinParams): MatchFieldParams => parseNumbers(SPEC, params);
