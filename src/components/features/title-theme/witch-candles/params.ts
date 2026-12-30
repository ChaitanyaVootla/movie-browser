import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface WitchCandlesParams {
  /** Size of the group. */
  size: number;
  /** Feathers that float up. */
  feathers: number;
  /** Seconds between draughts. */
  draught: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  feathers: { default: 15, min: 0, max: 30, int: true },
  draught: { default: 5, min: 2, max: 60 },
} satisfies ParamSpec<keyof WitchCandlesParams>;
export const WITCH_CANDLES_DEFAULTS: WitchCandlesParams = defaultsOf(SPEC);
export const parseWitchCandlesParams = (p: SkinParams): WitchCandlesParams => parseNumbers(SPEC, p);
