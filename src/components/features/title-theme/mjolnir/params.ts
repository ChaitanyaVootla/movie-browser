/**
 * Authored params of the mjolnir skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws: a missing, non-numeric or
 * non-finite value takes the default.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface MjolnirParams {
  /** 0.6..1.4 [1]: size multiplier (the head is 20% of the hero's height wide on desktop). */
  size: number;
  /** 4..60 s [10, 16]: the quiet between two threads of light over the head (random in range). */
  boltMin: number;
  boltMax: number;
  /** 1..10 s [3]: the shortest time between two calls. */
  cooldown: number;
  /** 0..1 [1]: which flat spot on the letters it stands on (1 = the rightmost that is clear of faces). */
  perch: number;
}

const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  boltMin: { default: 10, min: 4, max: 60 },
  boltMax: { default: 16, min: 4, max: 60 },
  cooldown: { default: 3, min: 1, max: 10 },
  perch: { default: 1, min: 0, max: 1 },
} satisfies ParamSpec<keyof MjolnirParams>;

export const MJOLNIR_DEFAULTS: MjolnirParams = defaultsOf(SPEC);

export function parseMjolnirParams(params: SkinParams): MjolnirParams {
  const p = parseNumbers(SPEC, params);
  return { ...p, boltMax: Math.max(p.boltMin, p.boltMax) };
}
