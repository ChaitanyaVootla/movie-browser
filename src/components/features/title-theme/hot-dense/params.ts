import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface HotDenseParams {
  /** Size multiplier of the atom. */
  size: number;
  /** Seconds after it is ready until the universe starts by itself, once; 0 = never. */
  auto: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.3 },
  auto: { default: 3, min: 0, max: 20 },
} satisfies ParamSpec<keyof HotDenseParams>;
export const HOT_DENSE_DEFAULTS: HotDenseParams = defaultsOf(SPEC);
export const parseHotDenseParams = (p: SkinParams): HotDenseParams => parseNumbers(SPEC, p);
