import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface PaperBoatParams {
  /** Size multiplier of the boats (and the waves with them). */
  size: number;
  /** How fast the stream runs; 1 = the design's own pace. */
  current: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  current: { default: 1, min: 0.4, max: 2 },
} satisfies ParamSpec<keyof PaperBoatParams>;
export const PAPER_BOAT_DEFAULTS: PaperBoatParams = defaultsOf(SPEC);
export const parsePaperBoatParams = (p: SkinParams): PaperBoatParams => parseNumbers(SPEC, p);
