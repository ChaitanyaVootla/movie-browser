import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface PortalParams {
  /** Size, 1 = as placed. */
  size: number;
  /** Speed of the swirl, 1 = slow and thick. */
  swirl: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  swirl: { default: 1, min: 0, max: 3 },
} satisfies ParamSpec<keyof PortalParams>;
export const PORTAL_DEFAULTS: PortalParams = defaultsOf(SPEC);
export const parsePortalParams = (p: SkinParams): PortalParams => parseNumbers(SPEC, p);
