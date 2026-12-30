import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface GoldCoinParams {
  /** Size multiplier. */
  size: number;
  /** Seconds it takes to settle on its rim. */
  settle: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  settle: { default: 2.5, min: 1.2, max: 4 },
} satisfies ParamSpec<keyof GoldCoinParams>;
export const GOLD_COIN_DEFAULTS: GoldCoinParams = defaultsOf(SPEC);
export const parseGoldCoinParams = (p: SkinParams): GoldCoinParams => parseNumbers(SPEC, p);
