/**
 * Authored params of the Golden Snitch skin (`layers.skin.params`, untyped)
 * parsed into typed, clamped values. Pure; never throws: a missing, non-numeric
 * or non-finite value takes the default.
 */

import type { SkinParams } from "../skin-params";

export interface SnitchParams {
  /**
   * 0..1 [0]. The films darken from Philosopher's Stone to Deathly Hallows: at 0
   * the Snitch is bright candle gold and comes out often; at 1 its gold is dim
   * and brassy, its glow and trail are faint, and it shows itself rarely.
   */
  mood: number;
  /** 0.6..1.6 [1]: body size multiplier (the wings follow). */
  size: number;
  /** 0 or 1 [1]: the tiny "+150" and "I open at the close" on a catch. */
  words: 0 | 1;
}

export const SNITCH_DEFAULTS: SnitchParams = { mood: 0, size: 1, words: 1 };

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function parseSnitchParams(params: SkinParams): SnitchParams {
  const d = SNITCH_DEFAULTS;
  return {
    mood: num(params?.mood, d.mood, 0, 1),
    size: num(params?.size, d.size, 0.6, 1.6),
    words: num(params?.words, d.words, 0, 1) >= 0.5 ? 1 : 0,
  };
}

/** What the mood does to the look and to how often the Snitch is around. */
export interface MoodTraits {
  /** Multiplies the gold's lightness (1 = full candle gold). */
  brightness: number;
  /** 0..1: how far the gold is pulled toward a cold, greyed brass. */
  tarnish: number;
  /** Alpha of the warm aura around the body. */
  glow: number;
  /** Multiplies how many motes the trail sheds. */
  trail: number;
  /** Delay before the first appearance, ms. */
  firstDelayMs: number;
  /** Multiplies every absence (time spent away from the hero). */
  absence: number;
  /** Multiplies how long a visit lasts before it leaves on its own. */
  visit: number;
}

export function moodTraits(mood: number): MoodTraits {
  const m = Math.min(1, Math.max(0, Number.isFinite(mood) ? mood : 0));
  return {
    brightness: 1 - 0.36 * m,
    tarnish: 0.55 * m,
    glow: 0.2 - 0.12 * m,
    trail: 1 - 0.6 * m,
    firstDelayMs: 700 + 3800 * m,
    absence: 1 + 3 * m,
    visit: 1 - 0.45 * m,
  };
}
