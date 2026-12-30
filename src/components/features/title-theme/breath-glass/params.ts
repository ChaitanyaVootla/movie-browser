import type { SkinParams } from "../skin-params";
import { defaultsOf, parseNumbers } from "../kit";

const SPEC = {
  /** Seconds of quiet between two breaths that come by themselves, about; 0 = never. */
  breaths: { default: 11, min: 0, max: 120 },
  /** Seconds until half a finger's trace is gone from the glass. */
  memory: { default: 240, min: 20, max: 1200 },
} as const;

export type BreathGlassParams = { [K in keyof typeof SPEC]: number };
export const BREATH_GLASS_DEFAULTS: BreathGlassParams = defaultsOf(SPEC);
export const parseBreathGlassParams = (params: SkinParams): BreathGlassParams => parseNumbers(SPEC, params);
