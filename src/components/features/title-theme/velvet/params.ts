/** Authored params of the velvet skin, clamped. */
import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** Seconds between two breaths that go through a fold by themselves, about. */
  every: { default: 12, min: 5, max: 60 },
  /** Seconds a drawn stroke stays before the air smooths it out. */
  keep: { default: 12, min: 3, max: 40 },
} as const;

export type VelvetParams = { [K in keyof typeof SPEC]: number };
export const VELVET_DEFAULTS: VelvetParams = defaultsOf(SPEC);
export const parseVelvetParams = (params: SkinParams): VelvetParams => parseNumbers(SPEC, params);
