/** Authored params of the ivy-walls skin, clamped. */
import { defaultsOf, parseNumbers } from "../kit";
import type { SkinParams } from "../skin-params";

const SPEC = {
  /** How much of the concrete the ivy has taken. */
  growth: { default: 1, min: 0.5, max: 1.4 },
  /** Seconds between the small events of a resting maze, about. */
  every: { default: 17, min: 8, max: 90 },
} as const;

export type IvyWallsParams = { [K in keyof typeof SPEC]: number };
export const IVY_WALLS_DEFAULTS: IvyWallsParams = defaultsOf(SPEC);
export const parseIvyWallsParams = (params: SkinParams): IvyWallsParams => parseNumbers(SPEC, params);
