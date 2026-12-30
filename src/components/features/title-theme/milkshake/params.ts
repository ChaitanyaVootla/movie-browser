import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface MilkshakeParams {
  /** Size multiplier. */
  size: number;
  /** Seconds between two faults of the neon. */
  neon: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.3 },
  neon: { default: 7, min: 3, max: 60 },
} satisfies ParamSpec<keyof MilkshakeParams>;
export const MILKSHAKE_DEFAULTS: MilkshakeParams = defaultsOf(SPEC);
export const parseMilkshakeParams = (p: SkinParams): MilkshakeParams => parseNumbers(SPEC, p);
