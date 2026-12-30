import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface DarkDuctParams {
  /** How strong the torch is. */
  torch: number;
  /** Seconds between the things that happen by themselves, about. */
  every: number;
}

const SPEC = {
  torch: { default: 1, min: 0.4, max: 1.6 },
  every: { default: 16, min: 4, max: 60 },
} satisfies ParamSpec<keyof DarkDuctParams>;

export const DARK_DUCT_DEFAULTS: DarkDuctParams = defaultsOf(SPEC);
export const parseDarkDuctParams = (p: SkinParams): DarkDuctParams => parseNumbers(SPEC, p);
