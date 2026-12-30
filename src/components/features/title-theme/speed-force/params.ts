import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface SpeedForceParams {
  /** Seconds between the small discharges at rest. */
  rest: number;
  /** Brightness of everything that glows. */
  glow: number;
  /** Seconds after it is ready until he runs by himself; 0 = never. */
  auto: number;
}
const SPEC = {
  rest: { default: 3, min: 0.6, max: 8 },
  glow: { default: 1, min: 0.4, max: 1.6 },
  auto: { default: 3, min: 0, max: 20 },
} satisfies ParamSpec<keyof SpeedForceParams>;
export const SPEED_FORCE_DEFAULTS: SpeedForceParams = defaultsOf(SPEC);
export const parseSpeedForceParams = (p: SkinParams): SpeedForceParams => parseNumbers(SPEC, p);
