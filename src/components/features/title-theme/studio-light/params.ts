import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface StudioLightParams {
  /** Size multiplier. */
  size: number;
  /** Seconds it stays lit after a click. */
  hold: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  hold: { default: 6, min: 2, max: 20 },
} satisfies ParamSpec<keyof StudioLightParams>;
export const STUDIO_LIGHT_DEFAULTS: StudioLightParams = defaultsOf(SPEC);
export const parseStudioLightParams = (p: SkinParams): StudioLightParams => parseNumbers(SPEC, p);
