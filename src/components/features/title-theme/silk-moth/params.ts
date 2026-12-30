import type { SkinParams } from "../skin-params";
import { defaultsOf, parseNumbers } from "../kit";

/** Optional tuning from the look's `skin.params` (all have defaults here). */
const SPEC = {
  /** Size factor for the moth [1]. */
  size: { default: 1, min: 0.6, max: 1.4 },
  /** Mean gap between its own doings, seconds [5.5]. */
  stir: { default: 5.5, min: 1.5, max: 30 },
} as const;

export type SilkMothParams = { [K in keyof typeof SPEC]: number };

export const SILK_MOTH_DEFAULTS: SilkMothParams = defaultsOf(SPEC);
export const parseSilkMothParams = (params?: SkinParams): SilkMothParams => parseNumbers(SPEC, params);
