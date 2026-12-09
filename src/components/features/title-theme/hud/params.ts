/**
 * Authored params of the hud skin (`layers.skin.params`, untyped) parsed into
 * typed, clamped values. Pure; never throws: a missing, non-numeric or
 * non-finite value takes the default.
 */

import type { SkinParams } from "../skin-params";

export interface HudParams {
  /** 0.6..1.6 [1]: size multiplier (the outer ring is ~14% of the hero's height across). */
  size: number;
  /** 0..1 [0.44, 0.40]: where it scans at rest on desktop, shares of the hero. */
  homeX: number;
  homeY: number;
  /** 0..1 [0.47]: where the suit starts in the backdrop image (share of the image's width); over it the HUD dims. */
  suitX: number;
  /** 4..60 s [10]: shortest dwell before it glides to another point of the empty left (the longest is +50%). */
  glideEvery: number;
}

export const HUD_DEFAULTS: HudParams = {
  size: 1,
  homeX: 0.44,
  homeY: 0.4,
  suitX: 0.47,
  glideEvery: 10,
};

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function parseHudParams(params: SkinParams): HudParams {
  const d = HUD_DEFAULTS;
  return {
    size: num(params?.size, d.size, 0.6, 1.6),
    homeX: num(params?.homeX, d.homeX, 0, 1),
    homeY: num(params?.homeY, d.homeY, 0, 1),
    suitX: num(params?.suitX, d.suitX, 0, 1),
    glideEvery: num(params?.glideEvery, d.glideEvery, 4, 60),
  };
}
