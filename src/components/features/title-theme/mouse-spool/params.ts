import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface MouseSpoolParams {
  /** Size multiplier. */
  size: number;
  /** Hairs of the coat on a desktop screen (phones draw about half). */
  hairs: number;
  /** Seconds from ready to its first outing; 0 = only when it is played with. */
  first: number;
}
const SPEC = {
  size: { default: 1, min: 0.7, max: 1.3 },
  hairs: { default: 12000, min: 2000, max: 16000, int: true },
  first: { default: 1.6, min: 0, max: 20 },
} satisfies ParamSpec<keyof MouseSpoolParams>;
export const MOUSE_SPOOL_DEFAULTS: MouseSpoolParams = defaultsOf(SPEC);
export const parseMouseSpoolParams = (p: SkinParams): MouseSpoolParams => parseNumbers(SPEC, p);
