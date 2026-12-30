/** Authored params of the ribbed-glass skin, clamped. */
import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** Where the pane rests: the middle of it, as a share of the title's width. */
  rest: { default: 0.402, min: 0.2, max: 0.85 },
  /** How heavy it is: 1.3 runs on longer and starts later. */
  weight: { default: 1, min: 0.6, max: 1.5 },
  /** Seconds between two moves of its own, about. */
  every: { default: 17, min: 8, max: 60 },
} as const;

export type RibbedGlassParams = { [K in keyof typeof SPEC]: number };
export const RIBBED_GLASS_DEFAULTS: RibbedGlassParams = defaultsOf(SPEC);
export const parseRibbedGlassParams = (params: SkinParams): RibbedGlassParams => parseNumbers(SPEC, params);
