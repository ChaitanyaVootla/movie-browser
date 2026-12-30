import type { SkinParams } from "../skin-params";
import { defaultsOf, parseNumbers } from "../kit";

const SPEC = {
  /** Seconds after the first shots hang in the air until he cuts one by himself, to show the trick; 0 = never. */
  first: { default: 3, min: 0, max: 20 },
  /** How long a bullet is, times the height of the title's letters. */
  size: { default: 1.12, min: 0.7, max: 1.6 },
} as const;

export type TwinKatanasParams = { [K in keyof typeof SPEC]: number };
export const TWIN_KATANAS_DEFAULTS: TwinKatanasParams = defaultsOf(SPEC);
export const parseTwinKatanasParams = (params: SkinParams): TwinKatanasParams => parseNumbers(SPEC, params);
