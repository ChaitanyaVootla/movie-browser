/**
 * Authored params for The Matrix's code rain (`layers.skin.params`, untyped),
 * parsed into typed, clamped values. Pure; never throws: a missing, unknown or
 * non-finite value takes the default.
 *
 * - density 0.4..1.6 [1]: how many streams are alive at once (1 = about 22 near
 *   streams in the full-strength band on a 1440 desktop, about 14 on a phone).
 * - speed 0.5..1.8 [1]: multiplies every stream's tick rate.
 * - full 0.1..0.5 [0.26] / reach 0.2..0.8 [0.46]: on desktop the rain is at full
 *   strength from the hero's left edge to `full` x its width, then fades out by
 *   `reach` (always at least 0.08 past `full`).
 * - reflection 0 | 1 [1]: the rain mirrored in the shades of the pinned still
 *   (desktop only; only when that exact still is on screen, uncropped).
 */

import type { SkinParams } from "../skin-params";

export interface CodeRainParams {
  density: number;
  speed: number;
  full: number;
  reach: number;
  reflection: boolean;
}

export const CODE_RAIN_DEFAULTS: CodeRainParams = {
  density: 1,
  speed: 1,
  full: 0.26,
  reach: 0.46,
  reflection: true,
};

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function flag(raw: number | string | undefined, fallback: boolean): boolean {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw !== 0 : fallback;
  if (typeof raw !== "string") return fallback;
  const v = raw.trim().toLowerCase();
  if (v === "1" || v === "on" || v === "true" || v === "yes") return true;
  if (v === "0" || v === "off" || v === "false" || v === "no") return false;
  return fallback;
}

export function parseCodeRainParams(params: SkinParams): CodeRainParams {
  const full = num(params?.full, CODE_RAIN_DEFAULTS.full, 0.1, 0.5);
  const reach = Math.max(full + 0.08, num(params?.reach, CODE_RAIN_DEFAULTS.reach, 0.2, 0.8));
  return {
    density: num(params?.density, CODE_RAIN_DEFAULTS.density, 0.4, 1.6),
    speed: num(params?.speed, CODE_RAIN_DEFAULTS.speed, 0.5, 1.8),
    full,
    reach: Math.min(0.9, reach),
    reflection: flag(params?.reflection, CODE_RAIN_DEFAULTS.reflection),
  };
}
