/** Authored params of the leaf-pile skin, clamped. */
import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** Size of the leaves: 1 is a hand at the scale of the hero. */
  size: { default: 1, min: 0.75, max: 1.3 },
  /** How hard the wind blows and how high a kick throws. */
  wind: { default: 1, min: 0.5, max: 1.4 },
  /** Seconds between the small events of a resting pile, about. */
  every: { default: 13, min: 6, max: 60 },
} as const;

export type LeafPileParams = { [K in keyof typeof SPEC]: number };
export const LEAF_PILE_DEFAULTS: LeafPileParams = defaultsOf(SPEC);
export const parseLeafPileParams = (params: SkinParams): LeafPileParams => parseNumbers(SPEC, params);
