import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface UmbrellaParams {
  /** Size multiplier. */
  size: number;
  /** Mean seconds between gusts. */
  gust: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  gust: { default: 7, min: 3, max: 60 },
} satisfies ParamSpec<keyof UmbrellaParams>;
export const UMBRELLA_DEFAULTS: UmbrellaParams = defaultsOf(SPEC);
export const parseUmbrellaParams = (p: SkinParams): UmbrellaParams => parseNumbers(SPEC, p);
