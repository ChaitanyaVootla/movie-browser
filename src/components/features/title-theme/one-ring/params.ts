/**
 * Authored params of the One Ring skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values, and what the mood does to the Ring. Pure; never
 * throws: a missing, non-numeric or non-finite value takes the default.
 */

import type { SkinParams } from "../skin-params";

export interface RingParams {
  /**
   * 0..1 [0]. The Ring's heat across the three films: 0 (Fellowship) is cold
   * gold whose writing wakes only when approached; 0.5 (Two Towers) keeps a
   * faint ember line; 1 (Return of the King) always smoulders, shimmers with
   * heat, blazes sooner and lands from a drop in a brief red glow.
   */
  mood: number;
}

export const RING_DEFAULTS: RingParams = { mood: 0 };

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function parseRingParams(params: SkinParams): RingParams {
  return { mood: num(params?.mood, RING_DEFAULTS.mood, 0, 1) };
}

export interface RingTraits {
  /** Heat the writing never cools below (0 = invisible at rest). */
  baseHeat: number;
  /** Pointer distance, as a share of the hero's width, where the writing starts to wake. */
  wake: number;
  /** Pointer distance, as a share of the hero's width, of full blaze. */
  blaze: number;
  /** 0..1: the heat haze above the Ring. */
  shimmer: number;
  /** 0..1: the red glow it lands in when dropped. */
  landingFlash: number;
  /** 0..1: how warm the environment it reflects is at rest (0 = cold, clean gold). */
  warmth: number;
}

export function ringTraits(mood: number): RingTraits {
  const m = Math.min(1, Math.max(0, Number.isFinite(mood) ? mood : 0));
  return {
    baseHeat: m <= 0.5 ? 0.3 * m : 0.15 + 0.46 * (m - 0.5),
    wake: 0.2 + 0.1 * m,
    blaze: 0.08 + 0.06 * m,
    shimmer: Math.max(0, (m - 0.5) * 2),
    landingFlash: Math.max(0, (m - 0.5) * 2),
    warmth: 0.15 + 0.45 * m,
  };
}
