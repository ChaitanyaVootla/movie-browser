import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface ProphecyParams {
  /** Size multiplier. */
  size: number;
  /** How fast the mist turns at rest. */
  turn: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  turn: { default: 1, min: 0.3, max: 3 },
} satisfies ParamSpec<keyof ProphecyParams>;
export const PROPHECY_DEFAULTS: ProphecyParams = defaultsOf(SPEC);
export const parseProphecyParams = (p: SkinParams): ProphecyParams => parseNumbers(SPEC, p);
