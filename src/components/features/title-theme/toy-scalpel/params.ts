import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface ToyScalpelParams {
  /** Size multiplier. */
  size: number;
  /** Seconds between the times the fingers turn it over. */
  turn: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  turn: { default: 7, min: 3, max: 30 },
} satisfies ParamSpec<keyof ToyScalpelParams>;
export const TOY_SCALPEL_DEFAULTS: ToyScalpelParams = defaultsOf(SPEC);
export const parseToyScalpelParams = (p: SkinParams): ToyScalpelParams => parseNumbers(SPEC, p);
