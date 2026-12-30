/** Authored params of the stone-breach skin, clamped. */
import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** Size of the blocks, 1 = as designed. */
  size: { default: 1, min: 0.7, max: 1.5 },
  /** Seconds after it has come in until the first stone lets go by itself. */
  first: { default: 1.1, min: 0.2, max: 20 },
  /** Seconds between two small things that happen by themselves, about. */
  every: { default: 17, min: 5, max: 90 },
  /** Seconds a hole stays open before the wall begins to close it. */
  open: { default: 6, min: 1, max: 60 },
} as const;

export type StoneBreachParams = { [K in keyof typeof SPEC]: number };
export const STONE_BREACH_DEFAULTS: StoneBreachParams = defaultsOf(SPEC);
export const parseStoneBreachParams = (params: SkinParams): StoneBreachParams => parseNumbers(SPEC, params);
