import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface BatSwarmParams {
  /** Size multiplier of every bat. */
  size: number;
  /** Pieces the cape breaks into on a desktop (one bat each). */
  swarm: number;
  /** Bats hanging under the title. */
  roost: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  swarm: { default: 310, min: 80, max: 360, int: true },
  roost: { default: 4, min: 0, max: 12, int: true },
} satisfies ParamSpec<keyof BatSwarmParams>;
export const BAT_SWARM_DEFAULTS: BatSwarmParams = defaultsOf(SPEC);
export const parseBatSwarmParams = (p: SkinParams): BatSwarmParams => parseNumbers(SPEC, p);
