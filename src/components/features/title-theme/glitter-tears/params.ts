import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface GlitterTearsParams {
  /** Size of the flakes and tears. */
  size: number;
  /** How many tears run down the word. */
  tears: number;
  /** Seconds between fresh tears. */
  every: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.6 },
  tears: { default: 13, min: 3, max: 24, int: true },
  every: { default: 7, min: 2, max: 30 },
} satisfies ParamSpec<keyof GlitterTearsParams>;
export const GLITTER_TEARS_DEFAULTS: GlitterTearsParams = defaultsOf(SPEC);
export const parseGlitterTearsParams = (p: SkinParams): GlitterTearsParams => parseNumbers(SPEC, p);
