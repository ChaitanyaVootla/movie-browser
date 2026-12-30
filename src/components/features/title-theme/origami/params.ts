import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface OrigamiParams {
  /** Size multiplier. */
  size: number;
  /** Seconds between its own small stirs. */
  stir: number;
  /** Banknotes in the air at once. */
  notes: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  stir: { default: 7, min: 3, max: 30 },
  notes: { default: 5, min: 0, max: 6, int: true },
} satisfies ParamSpec<keyof OrigamiParams>;
export const ORIGAMI_DEFAULTS: OrigamiParams = defaultsOf(SPEC);
export const parseOrigamiParams = (p: SkinParams): OrigamiParams => parseNumbers(SPEC, p);
