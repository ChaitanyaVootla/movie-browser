/** What a title look may set for the lamp and its shadows. */
import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** How far a draught swings the lamp, in shade radii. */
  sway: { default: 2.5, min: 0.5, max: 3.5 },
  /** Seconds the air stands still between two draughts, about. */
  every: { default: 24, min: 6, max: 90 },
  /** How little the shadows obey from the start, 0 to 1. */
  stray: { default: 0.24, min: 0, max: 1 },
} as const;

export type StrayShadowsParams = { [K in keyof typeof SPEC]: number };
export const DEFAULTS: StrayShadowsParams = defaultsOf(SPEC);
export const parseStrayShadowsParams = (params?: SkinParams): StrayShadowsParams => parseNumbers(SPEC, params);
