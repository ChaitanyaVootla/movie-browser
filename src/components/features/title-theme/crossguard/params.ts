import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface CrossguardParams {
  /** Size multiplier. */
  size: number;
  /** Mean seconds between flakes that hit the blade. */
  flake: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  flake: { default: 1.3, min: 0.3, max: 20 },
} satisfies ParamSpec<keyof CrossguardParams>;
export const CROSSGUARD_DEFAULTS: CrossguardParams = defaultsOf(SPEC);
export const parseCrossguardParams = (p: SkinParams): CrossguardParams => parseNumbers(SPEC, p);
