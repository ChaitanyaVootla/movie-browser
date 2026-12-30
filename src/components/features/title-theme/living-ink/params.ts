import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface InkParams {
  /** How high the ink stands at rest (multiplier). */
  depth: number;
  /** Mean seconds between the things it does by itself. */
  every: number;
  /** Seconds between far lightning. */
  storm: number;
}
const SPEC = {
  depth: { default: 1, min: 0.4, max: 1.6 },
  every: { default: 7, min: 3, max: 60 },
  storm: { default: 26, min: 8, max: 240 },
} satisfies ParamSpec<keyof InkParams>;
export const INK_DEFAULTS: InkParams = defaultsOf(SPEC);
export const parseInkParams = (p: SkinParams): InkParams => parseNumbers(SPEC, p);
