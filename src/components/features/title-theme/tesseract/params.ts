/**
 * Authored params of the Tesseract skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws: a missing, non-numeric or
 * non-finite value takes the default.
 */

import type { SkinParams } from "../skin-params";

export interface TesseractParams {
  /** 0.7..1.5 [1]: the cube's size multiplier (edge 11.5% of the hero's height at 1). */
  size: number;
  /** 0.5..1.5 [1]: how bright the energy inside burns (and how far its light falls). */
  energy: number;
  /** 0..10000 [24428]: seeds the surge timing and the arcs, so a visit looks the same. */
  seed: number;
}

export const TESSERACT_DEFAULTS: TesseractParams = { size: 1, energy: 1, seed: 24428 };

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function parseTesseractParams(params: SkinParams): TesseractParams {
  const d = TESSERACT_DEFAULTS;
  return {
    size: num(params?.size, d.size, 0.7, 1.5),
    energy: num(params?.energy, d.energy, 0.5, 1.5),
    seed: Math.round(num(params?.seed, d.seed, 0, 10000)),
  };
}
