import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface PensieveParams {
  /** Size multiplier. */
  size: number;
  /** How fast the memory turns at rest. */
  drift: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  drift: { default: 1, min: 0.3, max: 2.5 },
} satisfies ParamSpec<keyof PensieveParams>;
export const PENSIEVE_DEFAULTS: PensieveParams = defaultsOf(SPEC);
export const parsePensieveParams = (p: SkinParams): PensieveParams => parseNumbers(SPEC, p);
