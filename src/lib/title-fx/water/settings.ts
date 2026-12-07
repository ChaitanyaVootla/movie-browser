/**
 * Map a look's generic layer settings onto the water engines.
 * `undefined` (or an empty object) gives today's tuning exactly.
 * Ranges (plan Global Constraints): intensity 0-1.5, speed 0.25-2, scale 0.5-2.
 * Non-finite values fall back to the default; nothing here can divide by zero.
 */

import type { LayerSettings } from "@/lib/title-looks/types";

const finite = (v: number | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function intensityOf(s?: LayerSettings): number {
  return finite(s?.intensity) ? clamp(s.intensity, 0, 1.5) : 1;
}
function speedOf(s?: LayerSettings): number {
  return finite(s?.speed) ? clamp(s.speed, 0.25, 2) : 1;
}
function scaleOf(s?: LayerSettings): number {
  return finite(s?.scale) ? clamp(s.scale, 0.5, 2) : 1;
}
function seedOf(s?: LayerSettings): number | null {
  return finite(s?.seed) ? Math.trunc(s.seed) : null;
}

/** False when the layer should not mount at all (intensity 0). */
export function waterActive(s?: LayerSettings): boolean {
  return intensityOf(s) > 0;
}

export interface CausticsTuning {
  /** Multiplier on the shafts, surface band and focus brightening. */
  light: number;
  /** Multiplier on the refraction displacement (css px). */
  displace: number;
  /** Multiplier on the water's clock. */
  timeScale: number;
  /** Multiplier on wavelengths and shaft widths. */
  waveScale: number;
  /** Fixed seed for the water surface, or null for the page's own. */
  seed: number | null;
}

export function causticsTuning(s?: LayerSettings): CausticsTuning {
  const i = intensityOf(s);
  return { light: i, displace: i, timeScale: speedOf(s), waveScale: scaleOf(s), seed: seedOf(s) };
}

export interface RainTuning {
  /** Layer opacity, 0-1 (intensity up to 1). */
  opacity: number;
  /** Drop and bead count multiplier (intensity above 1 adds water). */
  amount: number;
  /** Haze on the pane between drops. */
  haze: number;
  /** Lens strength of each drop (how much wider and inverted its view is). */
  lens: number;
  /** Multiplier on simulation time (sliding, spawning, fog). */
  timeScale: number;
  /** Multiplier on drop and bead size. */
  size: number;
  /** Fixed seed for the drop layout, or null for the page's own. */
  seed: number | null;
}

export const RAIN_HAZE = 0.07;
export const RAIN_LENS = 1.7;

export function rainTuning(s?: LayerSettings): RainTuning {
  const i = intensityOf(s);
  return {
    opacity: Math.min(1, i),
    amount: Math.max(1, i),
    haze: RAIN_HAZE * i,
    lens: RAIN_LENS,
    timeScale: speedOf(s),
    size: scaleOf(s),
    seed: seedOf(s),
  };
}
