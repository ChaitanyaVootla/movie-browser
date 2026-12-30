import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface ForceLiftParams {
  /** Mean rest between two letters that rise by themselves (s); 0 = never. */
  every: number;
  /** How high things are lifted, as a share of the design. */
  height: number;
}

const SPEC = {
  every: { default: 6, min: 0, max: 60 },
  height: { default: 1, min: 0.5, max: 1.5 },
} satisfies ParamSpec<keyof ForceLiftParams>;

export const FORCE_LIFT_DEFAULTS: ForceLiftParams = defaultsOf(SPEC);
export const parseForceLiftParams = (params: SkinParams | undefined): ForceLiftParams => parseNumbers(SPEC, params ?? {});
