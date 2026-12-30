/** Authored params of the bog-bubbles skin, clamped. */
import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** How large the bubbles grow. */
  size: { default: 1, min: 0.6, max: 1.4 },
  /** Seconds between two bubbles that come by themselves, about. */
  every: { default: 4.8, min: 1.5, max: 12 },
  /** Seconds between two letters that sink and are burped up again, about. */
  sink: { default: 17, min: 7, max: 60 },
} as const;

export type BogBubblesParams = { [K in keyof typeof SPEC]: number };
export const BOG_BUBBLES_DEFAULTS: BogBubblesParams = defaultsOf(SPEC);
export const parseBogBubblesParams = (params: SkinParams): BogBubblesParams => parseNumbers(SPEC, params);
