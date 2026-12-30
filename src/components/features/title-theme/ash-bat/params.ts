import type { SkinParams } from "../skin-params";
import { defaultsOf, parseNumbers } from "../kit";

const SPEC = {
  /** The bat's length against its default. */
  size: { default: 1, min: 0.6, max: 1.3 },
  /** Seconds of quiet between two rounds of knocking, about; 0 = it never knocks by itself. */
  quiet: { default: 11, min: 0, max: 120 },
  /** Nobody touched it after this many rounds: it swings by itself, once; 0 = never. */
  rounds: { default: 3, min: 0, max: 20 },
} as const;

export type AshBatParams = { [K in keyof typeof SPEC]: number };
export const ASH_BAT_DEFAULTS: AshBatParams = defaultsOf(SPEC);
export const parseAshBatParams = (params: SkinParams): AshBatParams => parseNumbers(SPEC, params);
