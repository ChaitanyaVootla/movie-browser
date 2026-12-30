import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface IronChainParams {
  /** Where the black grass meets the red sky, share of the still's height. */
  horizon: number;
  /** Size of the links. */
  size: number;
  /** How hard it is to break by hand (1 = about two links' length past the point where it is taut). */
  strength: number;
}
const SPEC = {
  horizon: { default: 0.628, min: 0.3, max: 0.9 },
  size: { default: 1, min: 0.6, max: 1.5 },
  strength: { default: 1, min: 0.4, max: 2.5 },
} satisfies ParamSpec<keyof IronChainParams>;
export const IRON_CHAIN_DEFAULTS: IronChainParams = defaultsOf(SPEC);
export const parseIronChainParams = (p: SkinParams): IronChainParams => parseNumbers(SPEC, p);
