/** Authored params of the fizz-glass skin, clamped. */
import { parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** Seconds between the small stirrings when nobody touches it, about. */
  every: { default: 19, min: 8, max: 90 },
} as const;

export type FizzGlassParams = { [K in keyof typeof SPEC]: number };
export const parseFizzGlassParams = (params: SkinParams): FizzGlassParams => parseNumbers(SPEC, params);
