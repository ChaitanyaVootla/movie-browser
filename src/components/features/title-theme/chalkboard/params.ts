import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface ChalkboardParams {
  /** Size multiplier. */
  size: number;
  /** Which line is on the board first (lines.ts). */
  line: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  line: { default: 0, min: 0, max: 7, int: true },
} satisfies ParamSpec<keyof ChalkboardParams>;
export const CHALKBOARD_DEFAULTS: ChalkboardParams = defaultsOf(SPEC);
export const parseChalkboardParams = (p: SkinParams): ChalkboardParams => parseNumbers(SPEC, p);
