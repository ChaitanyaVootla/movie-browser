/**
 * Authored params of the joker-card skin (`layers.skin.params`, untyped)
 * parsed into typed, clamped values. Pure; never throws: a missing,
 * non-numeric or non-finite value takes the default.
 */

import type { SkinParams } from "../skin-params";

export interface JokerCardParams {
  /** 0.6..1.8 [1]: card size multiplier (the default is about 11% of the hero's height). */
  size: number;
  /** 1..20 s [5]: how long a landed card lies there before it burns. */
  rest: number;
  /** 0.6..4 s [1.6]: how long the burn takes to eat the card. */
  burn: number;
  /** 2..60 s [8, 15]: the wait after the smoke before the next card falls. */
  gapMin: number;
  gapMax: number;
  /** 0..1 [0.05, 0.42]: the band the card falls through, a share of the hero's width (desktop). */
  bandLeft: number;
  bandRight: number;
}

export const JOKER_CARD_DEFAULTS: JokerCardParams = {
  size: 1,
  rest: 5,
  burn: 1.6,
  gapMin: 8,
  gapMax: 15,
  bandLeft: 0.05,
  bandRight: 0.42,
};

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function parseJokerCardParams(params: SkinParams): JokerCardParams {
  const d = JOKER_CARD_DEFAULTS;
  const gapMin = num(params?.gapMin, d.gapMin, 2, 60);
  const gapMax = Math.max(gapMin, num(params?.gapMax, d.gapMax, 2, 60));
  const bandLeft = num(params?.bandLeft, d.bandLeft, 0, 0.9);
  // At least a tenth of the hero wide, so a card always has room to swoop.
  const bandRight = Math.max(Math.min(1, bandLeft + 0.1), num(params?.bandRight, d.bandRight, 0, 1));
  return {
    size: num(params?.size, d.size, 0.6, 1.8),
    rest: num(params?.rest, d.rest, 1, 20),
    burn: num(params?.burn, d.burn, 0.6, 4),
    gapMin,
    gapMax,
    bandLeft,
    bandRight,
  };
}
