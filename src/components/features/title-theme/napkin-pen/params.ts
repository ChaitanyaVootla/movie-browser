import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface NapkinPenParams {
  /** Size multiplier. */
  size: number;
}
const SPEC = { size: { default: 1, min: 0.6, max: 1.4 } } satisfies ParamSpec<keyof NapkinPenParams>;
export const NAPKIN_PEN_DEFAULTS: NapkinPenParams = defaultsOf(SPEC);
export const parseNapkinPenParams = (p: SkinParams): NapkinPenParams => parseNumbers(SPEC, p);
