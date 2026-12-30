import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface SokoviaParams {
  /** Size multiplier. */
  size: number;
  /** How much the dust under it shows, 0..1. */
  dust: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  dust: { default: 0.8, min: 0, max: 1 },
} satisfies ParamSpec<keyof SokoviaParams>;
export const SOKOVIA_DEFAULTS: SokoviaParams = defaultsOf(SPEC);
export const parseSokoviaParams = (p: SkinParams): SokoviaParams => parseNumbers(SPEC, p);
