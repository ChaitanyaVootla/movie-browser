/** Authored params of the pinstripe skin, clamped. */
import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** Seconds between two small things that happen by themselves, about. */
  every: { default: 11, min: 5, max: 60 },
  /** Yarns from one stripe to the next. */
  stripe: { default: 26, min: 10, max: 60, int: true },
} as const;

export type PinstripeParams = { [K in keyof typeof SPEC]: number };
export const PINSTRIPE_DEFAULTS: PinstripeParams = defaultsOf(SPEC);
export const parsePinstripeParams = (params: SkinParams): PinstripeParams => parseNumbers(SPEC, params);
