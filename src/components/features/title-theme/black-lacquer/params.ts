import type { SkinParams } from "../skin-params";
import { defaultsOf, parseNumbers } from "../kit";

const SPEC = {
  /** Seconds until the big drip on the edge gets heavy; 0 = nothing moves by itself. */
  first: { default: 1.4, min: 0, max: 30 },
  /** Seconds of quiet between two later drips or cuts that come by themselves, about; 0 = none. */
  again: { default: 17, min: 0, max: 180 },
} as const;

export type BlackLacquerParams = { [K in keyof typeof SPEC]: number };
export const BLACK_LACQUER_DEFAULTS: BlackLacquerParams = defaultsOf(SPEC);
export const parseBlackLacquerParams = (params: SkinParams): BlackLacquerParams => parseNumbers(SPEC, params);
