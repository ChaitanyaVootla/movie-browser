/**
 * Authored params of the saber skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws: a missing, non-numeric or
 * non-finite value takes the default.
 *
 * The franchise follow-ons (Empire, Jedi, The Force Awakens) reuse this prop
 * with another blade colour and a less stable blade; the hilt drawing stays.
 */

import type { SkinParams } from "../skin-params";

export interface SaberParams {
  /** 0..360 [232]: the blade's hue in degrees (232 = Luke's blue, 135 green, 8 red). */
  hue: number;
  /** 0.7..1.6 [1.35]: size multiplier of the hilt (1 = 15% of the hero's height; 1.35 is ~110x18px at 1440x900). */
  size: number;
  /** 0..8 s [1.5]: the saber lies dark this long after the page loads, then ignites. */
  igniteDelay: number;
  /** 0..1 [0]: how unstable the blade is (0 = a clean hum; 1 = a crackling, spitting blade). */
  unstable: number;
  /** 0..1 [0.578, 0.40]: the face in the backdrop (share of the image), kept clear of the blade. */
  faceX: number;
  faceY: number;
  /** 0..0.3 [0.05]: radius kept clear round the face, a share of the image's drawn width. */
  faceR: number;
}

export const SABER_DEFAULTS: SaberParams = {
  hue: 232,
  size: 1.35,
  igniteDelay: 1.5,
  unstable: 0,
  // Luke's head on the binary-sunset still.
  faceX: 0.578,
  faceY: 0.4,
  faceR: 0.05,
};

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function parseSaberParams(params: SkinParams): SaberParams {
  const d = SABER_DEFAULTS;
  return {
    hue: num(params?.hue, d.hue, 0, 360),
    size: num(params?.size, d.size, 0.7, 1.6),
    igniteDelay: num(params?.igniteDelay, d.igniteDelay, 0, 8),
    unstable: num(params?.unstable, d.unstable, 0, 1),
    faceX: num(params?.faceX, d.faceX, 0, 1),
    faceY: num(params?.faceY, d.faceY, 0, 1),
    faceR: num(params?.faceR, d.faceR, 0, 0.3),
  };
}
