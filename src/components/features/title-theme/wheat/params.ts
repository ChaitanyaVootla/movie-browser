/** Authored params of the wheat skin, clamped. */
import type { SkinParams } from "../skin-params";
import { defaultsOf, parseNumbers } from "../kit";

const SPEC = {
  /** Seconds between two gusts that come by themselves, about. */
  every: { default: 12, min: 3, max: 30 },
  /** How far the wind and the hand bend the wheat. */
  strength: { default: 1, min: 0, max: 1.6 },
  /** How many stalks of ours stand in the field, 1 = about 1500 on a desktop. */
  density: { default: 1, min: 0.2, max: 2 },
  /** How much of the field shows behind the title's text rows. */
  dim: { default: 0.4, min: 0.1, max: 1 },
} as const;

export type WheatParams = { [K in keyof typeof SPEC]: number };
export const WHEAT_DEFAULTS: WheatParams = defaultsOf(SPEC);
export const parseWheatParams = (params: SkinParams): WheatParams => parseNumbers(SPEC, params);
