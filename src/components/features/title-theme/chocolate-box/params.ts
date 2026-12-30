import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** Seconds after it has come in until the lid comes off. */
  first: { default: 0.9, min: 0.2, max: 20 },
  /** Seconds between two small stirrings, on average. */
  every: { default: 13, min: 4, max: 90 },
};

export type ChocolateBoxParams = { [K in keyof typeof SPEC]: number };
export const CHOCOLATE_BOX_DEFAULTS: ChocolateBoxParams = defaultsOf(SPEC);
export const parseChocolateBoxParams = (params?: SkinParams): ChocolateBoxParams => parseNumbers(SPEC, params);
