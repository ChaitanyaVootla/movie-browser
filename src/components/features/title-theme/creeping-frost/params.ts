import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface FrostParams {
  /** How far the cold gets by itself (multiplier of length and reach). */
  cold: number;
  /** Mean seconds between two spurts of growth. */
  every: number;
  /** Seconds until the ice is so thick that some of it lets go. */
  load: number;
}
const SPEC = {
  cold: { default: 1, min: 0.5, max: 1.5 },
  every: { default: 6, min: 3, max: 60 },
  load: { default: 48, min: 15, max: 600 },
} satisfies ParamSpec<keyof FrostParams>;
export const FROST_DEFAULTS: FrostParams = defaultsOf(SPEC);
export const parseFrostParams = (p: SkinParams): FrostParams => parseNumbers(SPEC, p);
