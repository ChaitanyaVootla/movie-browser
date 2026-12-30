import type { SkinParams } from "../skin-params";
import { defaultsOf, parseNumbers } from "../kit";

const SPEC = {
  /** Seconds after it is ready until a small building falls by itself, to show the trick; 0 = never. */
  first: { default: 3, min: 0, max: 20 },
  /** How bright the fires burn. */
  fire: { default: 1, min: 0.3, max: 1.6 },
} as const;

export type LastShotParams = { [K in keyof typeof SPEC]: number };
export const LAST_SHOT_DEFAULTS: LastShotParams = defaultsOf(SPEC);
export const parseLastShotParams = (params: SkinParams): LastShotParams => parseNumbers(SPEC, params);
