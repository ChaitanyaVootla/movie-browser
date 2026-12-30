import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface LocketParams {
  /** Size multiplier. */
  size: number;
  /** Heartbeats a minute. */
  pulse: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  pulse: { default: 48, min: 20, max: 120 },
} satisfies ParamSpec<keyof LocketParams>;
export const LOCKET_DEFAULTS: LocketParams = defaultsOf(SPEC);
export const parseLocketParams = (p: SkinParams): LocketParams => parseNumbers(SPEC, p);
