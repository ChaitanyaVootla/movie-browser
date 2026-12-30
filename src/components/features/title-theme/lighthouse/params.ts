import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface LighthouseParams {
  /** Size multiplier. */
  size: number;
  /** Seconds for one turn of the lamp. */
  turn: number;
  /** How far the beam reaches to the right, as a share of the hero's width: it dies before the face. */
  reach: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  turn: { default: 11, min: 6, max: 40 },
  reach: { default: 0.55, min: 0.2, max: 1 },
} satisfies ParamSpec<keyof LighthouseParams>;
export const LIGHTHOUSE_DEFAULTS: LighthouseParams = defaultsOf(SPEC);
export const parseLighthouseParams = (p: SkinParams): LighthouseParams => parseNumbers(SPEC, p);
