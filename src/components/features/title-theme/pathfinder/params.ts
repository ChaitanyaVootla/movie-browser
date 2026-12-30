import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface PathfinderParams {
  /** Size multiplier. */
  size: number;
  /** Mean seconds between glances of its own. */
  glance: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  glance: { default: 8, min: 3, max: 60 },
} satisfies ParamSpec<keyof PathfinderParams>;
export const PATHFINDER_DEFAULTS: PathfinderParams = defaultsOf(SPEC);
export const parsePathfinderParams = (p: SkinParams): PathfinderParams => parseNumbers(SPEC, p);
