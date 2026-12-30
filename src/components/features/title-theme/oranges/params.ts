import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface OrangesParams {
  /** Size multiplier. */
  size: number;
  /** How dark the room goes when the third one falls, 0..1. */
  dim: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  dim: { default: 0.72, min: 0, max: 1 },
} satisfies ParamSpec<keyof OrangesParams>;
export const ORANGES_DEFAULTS: OrangesParams = defaultsOf(SPEC);
export const parseOrangesParams = (p: SkinParams): OrangesParams => parseNumbers(SPEC, p);
