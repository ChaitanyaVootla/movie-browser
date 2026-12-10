/**
 * Authored params of the Goblet of Fire skin (`layers.skin.params`, untyped)
 * parsed into typed, clamped values. Pure; never throws: a missing,
 * non-numeric or non-finite value takes the default.
 */

import type { SkinParams } from "../skin-params";

export interface GobletParams {
  /** 0.7..1.4 [1]: size multiplier (cup 9% and flame 16% of the hero's height). */
  size: number;
  /** 0..1 [0.24]: where the cup stands, a share of the hero's width (desktop; kept on the logo). */
  x: number;
  /** 6..30 s [6]: the shortest time between two choosings. */
  cooldown: number;
}

export const GOBLET_DEFAULTS: GobletParams = { size: 1, x: 0.24, cooldown: 6 };

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function parseGobletParams(params: SkinParams): GobletParams {
  const d = GOBLET_DEFAULTS;
  return {
    size: num(params?.size, d.size, 0.7, 1.4),
    x: num(params?.x, d.x, 0, 1),
    cooldown: num(params?.cooldown, d.cooldown, 6, 30),
  };
}
