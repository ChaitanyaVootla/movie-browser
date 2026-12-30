/** Authored params of the basalt skin, clamped. */
import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** Width of the columns, 1 = as designed. */
  size: { default: 1, min: 0.75, max: 1.5 },
  /** Seconds after it has come in until the slow wave runs through the field. */
  first: { default: 1.6, min: 0.3, max: 20 },
  /** Seconds between two single columns that move by themselves, about. */
  every: { default: 11, min: 4, max: 60 },
} as const;

export type BasaltParams = { [K in keyof typeof SPEC]: number };
export const BASALT_DEFAULTS: BasaltParams = defaultsOf(SPEC);
export const parseBasaltParams = (params: SkinParams): BasaltParams => parseNumbers(SPEC, params);
