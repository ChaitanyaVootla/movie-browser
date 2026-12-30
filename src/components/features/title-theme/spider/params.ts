import type { SkinParams } from "../skin-params";
import { defaultsOf, parseNumbers } from "../kit";

/** Optional tuning from the look's `skin.params` (all have defaults here). */
const SPEC = {
  /** Size factor for the spider [1]. */
  size: { default: 1, min: 0.6, max: 1.5 },
  /** Mean gap between its own doings, seconds [4]. */
  stir: { default: 4, min: 1.5, max: 30 },
} as const;

export type SpiderParams = { [K in keyof typeof SPEC]: number };

export const SPIDER_DEFAULTS: SpiderParams = defaultsOf(SPEC);
export const parseSpiderParams = (params?: SkinParams): SpiderParams => parseNumbers(SPEC, params);
