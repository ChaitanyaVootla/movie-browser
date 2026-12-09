/**
 * Authored params for the Avatar woodsprites (`layers.skin.params`, untyped),
 * parsed into typed, clamped values. Pure; never throws: a missing, unknown or
 * non-finite value takes the default.
 *
 * - count 3..14 [9]: how many woodsprites drift beside the title (phones get
 *   about 70% of it, at least 3).
 * - tint "forest" | "sea": forest = the Tree of Souls' white-to-cyan glow
 *   (Avatar); sea = a more aquatic cyan with slower, longer-tailed drift
 *   (The Way of Water). Defaults per title, see `defaultTintForScope`.
 * - drift 0.3..1.6 [forest 1, sea 0.65]: how lively the drift and bob are.
 * - size 0.6..1.5 [1]: woodsprite size.
 */

import type { SkinParams } from "../skin-params";

export type WispTint = "forest" | "sea";

export interface EywaParams {
  count: number;
  tint: WispTint;
  drift: number;
  size: number;
}

export const EYWA_DEFAULTS: EywaParams = { count: 9, tint: "forest", drift: 1, size: 1 };
const SEA_DRIFT = 0.65;

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function tintOf(raw: number | string | undefined): WispTint | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim().toLowerCase();
  return v === "forest" || v === "sea" ? v : null;
}

/**
 * The tint a title gets when its look authors none. The Way of Water's spec
 * carries no params today, so its aquatic tint is keyed on the page's theme
 * scope (`data-title-theme`); an authored `tint` always wins.
 */
export function defaultTintForScope(scope: string | null | undefined): WispTint {
  return scope === "movie-76600" ? "sea" : "forest";
}

export function parseEywaParams(params: SkinParams, fallbackTint: WispTint = "forest"): EywaParams {
  const tint = tintOf(params?.tint) ?? fallbackTint;
  return {
    count: Math.round(num(params?.count, EYWA_DEFAULTS.count, 3, 14)),
    tint,
    drift: num(params?.drift, tint === "sea" ? SEA_DRIFT : EYWA_DEFAULTS.drift, 0.3, 1.6),
    size: num(params?.size, EYWA_DEFAULTS.size, 0.6, 1.5),
  };
}

/** Phones show fewer: the hero is a quarter of the area. */
export function phoneCount(count: number): number {
  return Math.max(3, Math.round(count * 0.7));
}
