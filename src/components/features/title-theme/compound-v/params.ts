import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface CompoundVParams {
  /** Size multiplier. */
  size: number;
  /** Where the heat vision comes from, as shares of the picture. */
  eyeX: number;
  eyeY: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  eyeX: { default: 0.6834, min: 0, max: 1 },
  eyeY: { default: 0.1889, min: 0, max: 1 },
} satisfies ParamSpec<keyof CompoundVParams>;
export const COMPOUND_V_DEFAULTS: CompoundVParams = defaultsOf(SPEC);
export const parseCompoundVParams = (p: SkinParams): CompoundVParams => parseNumbers(SPEC, p);
