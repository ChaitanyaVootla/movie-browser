import type { SkinParams } from "../skin-params";
import { defaultsOf, parseNumbers } from "../kit";

const SPEC = {
  /** Seconds after it is ready until the first gust; 0 = never. */
  first: { default: 0.6, min: 0, max: 20 },
  /** The door's radius on wide screens, as a share of the hero's height. */
  size: { default: 0.228, min: 0.14, max: 0.28 },
  /** Seconds it stands open when nobody touches it. */
  open: { default: 8, min: 3, max: 30 },
} as const;

export type RoundDoorParams = { [K in keyof typeof SPEC]: number };
export const ROUND_DOOR_DEFAULTS: RoundDoorParams = defaultsOf(SPEC);
export const parseRoundDoorParams = (params: SkinParams): RoundDoorParams => parseNumbers(SPEC, params);
