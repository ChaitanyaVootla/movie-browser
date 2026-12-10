/**
 * Authored params of the diary skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws: a missing, non-numeric or
 * non-finite value takes the default.
 */

import type { SkinParams } from "../skin-params";

export interface DiaryParams {
  /** 0.6..1.5 [1]: size multiplier (the default book is ~26% of the hero's height wide). */
  size: number;
  /** -15..15 degrees [-6]: how the open book lies (negative = its right side is higher). */
  tilt: number;
  /** 8..40 s [16]: mean quiet time between the lines the diary writes by itself (±4 s). */
  every: number;
  /** 1..30 s [5]: when its first line comes after the page loads. */
  first: number;
  /** 0.05..0.45 [0.14]: desktop, where the book's centre sits, a share of the hero's width. */
  x: number;
  /** 0.15..0.85 [0.3]: phone, the same for the screen's width. */
  phoneX: number;
}

export const DIARY_DEFAULTS: DiaryParams = {
  size: 1,
  tilt: -6,
  every: 16,
  first: 5,
  x: 0.14,
  phoneX: 0.3,
};

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function parseDiaryParams(params: SkinParams): DiaryParams {
  const d = DIARY_DEFAULTS;
  return {
    size: num(params?.size, d.size, 0.6, 1.5),
    tilt: num(params?.tilt, d.tilt, -15, 15),
    every: num(params?.every, d.every, 8, 40),
    first: num(params?.first, d.first, 1, 30),
    x: num(params?.x, d.x, 0.05, 0.45),
    phoneX: num(params?.phoneX, d.phoneX, 0.15, 0.85),
  };
}
