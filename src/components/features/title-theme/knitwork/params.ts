/** Authored params of the knitwork skin, clamped. */
import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** Seconds between two small things that happen by themselves, about. */
  every: { default: 9, min: 4, max: 40 },
  /** How easily the rows open. */
  loose: { default: 1, min: 0.4, max: 2.5 },
} as const;

export type KnitworkParams = { [K in keyof typeof SPEC]: number };
export const KNITWORK_DEFAULTS: KnitworkParams = defaultsOf(SPEC);
export const parseKnitworkParams = (params: SkinParams): KnitworkParams => parseNumbers(SPEC, params);
