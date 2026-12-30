import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface RazorCapParams {
  /** Size of the cap, 1 = about 28% of the hero's height. */
  size: number;
  /** Average seconds between two glints of the edge. */
  glint: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  glint: { default: 6, min: 2, max: 30 },
} satisfies ParamSpec<keyof RazorCapParams>;
export const RAZOR_CAP_DEFAULTS: RazorCapParams = defaultsOf(SPEC);
export const parseRazorCapParams = (p?: SkinParams): RazorCapParams => parseNumbers(SPEC, p);
