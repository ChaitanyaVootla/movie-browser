/** Authored params of the magic-silk skin, clamped. */
import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** Seconds between two breaths that go through the resting silk by themselves, about. */
  every: { default: 14, min: 5, max: 60 },
} as const;

export type MagicSilkParams = { [K in keyof typeof SPEC]: number };
export const MAGIC_SILK_DEFAULTS: MagicSilkParams = defaultsOf(SPEC);
export const parseMagicSilkParams = (params: SkinParams): MagicSilkParams => parseNumbers(SPEC, params);
