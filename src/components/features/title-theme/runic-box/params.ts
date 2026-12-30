import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface RunicBoxParams {
  /** Size multiplier. */
  size: number;
  /** How much of the spell leaks out, 0 = a dead box. */
  leak: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  leak: { default: 1, min: 0, max: 2 },
} satisfies ParamSpec<keyof RunicBoxParams>;
export const RUNIC_BOX_DEFAULTS: RunicBoxParams = defaultsOf(SPEC);
export const parseRunicBoxParams = (p: SkinParams): RunicBoxParams => parseNumbers(SPEC, p);
