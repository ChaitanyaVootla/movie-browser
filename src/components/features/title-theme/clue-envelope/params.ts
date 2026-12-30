import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface EnvelopeParams {
  /** Size multiplier. */
  size: number;
  /** Seconds a card stays out before it slides back by itself. */
  stay: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  stay: { default: 9, min: 3, max: 60 },
} satisfies ParamSpec<keyof EnvelopeParams>;
export const ENVELOPE_DEFAULTS: EnvelopeParams = defaultsOf(SPEC);
export const parseEnvelopeParams = (p: SkinParams): EnvelopeParams => parseNumbers(SPEC, p);
