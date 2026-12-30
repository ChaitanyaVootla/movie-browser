import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface CocoGuitarParams {
  /** Size multiplier. */
  size: number;
  /** How many loose petals lie at its foot. */
  petals: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  petals: { default: 46, min: 0, max: 80, int: true },
} satisfies ParamSpec<keyof CocoGuitarParams>;
export const COCO_GUITAR_DEFAULTS: CocoGuitarParams = defaultsOf(SPEC);
export const parseCocoGuitarParams = (p: SkinParams): CocoGuitarParams => parseNumbers(SPEC, p);
