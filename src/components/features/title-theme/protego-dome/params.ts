import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface ProtegoParams {
  /** Size multiplier. */
  size: number;
  /** Seconds it lies still between two swells of light. */
  rest: number;
}
const SPEC = {
  size: { default: 1, min: 0.8, max: 1.2 },
  rest: { default: 2.6, min: 0.5, max: 20 },
} satisfies ParamSpec<keyof ProtegoParams>;
export const PROTEGO_DEFAULTS: ProtegoParams = defaultsOf(SPEC);
export const parseProtegoParams = (p: SkinParams): ProtegoParams => parseNumbers(SPEC, p);
