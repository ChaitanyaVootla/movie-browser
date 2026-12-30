import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface LiveCablesParams {
  /** Thickness of the cables, times their normal one. */
  size: number;
  /** Mean seconds between two things they do by themselves; 0 = only when played with. */
  gap: number;
}
const SPEC = {
  size: { default: 1, min: 0.7, max: 1.3 },
  gap: { default: 4, min: 0, max: 30 },
} satisfies ParamSpec<keyof LiveCablesParams>;
export const LIVE_CABLES_DEFAULTS: LiveCablesParams = defaultsOf(SPEC);
export const parseLiveCablesParams = (p: SkinParams): LiveCablesParams => parseNumbers(SPEC, p);
