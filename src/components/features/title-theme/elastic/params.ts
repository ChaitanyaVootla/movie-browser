/** Authored params of the elastic skin, clamped. */
import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** Seconds between two things that fall from the trees, about. */
  every: { default: 11, min: 4, max: 40 },
  /** How tough the rubber is. */
  tough: { default: 1, min: 0.4, max: 2.5 },
} as const;

export type ElasticParams = { [K in keyof typeof SPEC]: number };
export const ELASTIC_DEFAULTS: ElasticParams = defaultsOf(SPEC);
export const parseElasticParams = (params: SkinParams): ElasticParams => parseNumbers(SPEC, params);
