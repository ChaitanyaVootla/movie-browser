/** Authored params of the star-saber skin, clamped. */
import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** Size of the saber, 1 = as large as the free sky between title and people allows. */
  size: { default: 1, min: 0.6, max: 1.15 },
  /** Seconds between two things it does by itself, about. */
  every: { default: 11, min: 5, max: 60 },
} as const;

export type StarSaberParams = { [K in keyof typeof SPEC]: number };
export const STAR_SABER_DEFAULTS: StarSaberParams = defaultsOf(SPEC);
export const parseStarSaberParams = (params: SkinParams | undefined): StarSaberParams => parseNumbers(SPEC, params ?? {});
