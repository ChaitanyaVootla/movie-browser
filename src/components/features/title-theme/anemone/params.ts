import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface AnemoneParams {
  /** Size multiplier. */
  size: number;
  /** Tentacles on a desktop screen (phones draw half). */
  tentacles: number;
  /** Seconds from ready to the first swim; 0 = only on a click. */
  first: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  tentacles: { default: 640, min: 120, max: 800, int: true },
  first: { default: 3, min: 0, max: 20 },
} satisfies ParamSpec<keyof AnemoneParams>;
export const ANEMONE_DEFAULTS: AnemoneParams = defaultsOf(SPEC);
export const parseAnemoneParams = (p: SkinParams): AnemoneParams => parseNumbers(SPEC, p);
