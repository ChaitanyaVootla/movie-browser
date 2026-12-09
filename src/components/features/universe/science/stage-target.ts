import type { LiveParams } from "@/components/features/title-theme/black-hole";
import type { HolePose } from "@/lib/universes";

/** Where the hole sits: in the hero, or beside / above the words of a step. */
export type HoleLayout = "hero" | "step";

/** What the canvas is asked to show, read every frame from a ref (no re-render). */
export interface StageTarget {
  pose: HolePose;
  /** The renderer's live switches for this moment (applied with `setParams`, no rebuild). */
  params: LiveParams;
  layout: HoleLayout;
  /**
   * Phones only: the share of the screen height left free above the step's
   * pinned card (measured by the stage). The hole is placed and sized to fit it.
   */
  band: number | null;
  /** True in the hero only: the pointer orbits the camera and a press falls in. */
  interactive: boolean;
  /** Bumped on every change, so a still frame (reduced motion) knows to redraw. */
  version: number;
}

export type Beaming = "off" | "soft" | "full";
export type ColourShift = "off" | "soft" | "physical";

/** Doppler beaming power per setting: off, this page's softened default, real light (g^4). */
export const BEAM_POWER: Record<Beaming, number> = { off: 0, soft: 1.3, full: 4 };

/** Colour-shift exponent per setting: none (the film), the title look, physical (g^1). */
export const SHIFT_POWER: Record<ColourShift, number> = { off: 0, soft: 0.15, physical: 1 };

export const HEIGHT_MIN = -14;
export const HEIGHT_MAX = 34;

export const STAGE_CHANGE_EVENT = "hole-stage-change";
/** The band a phone step's hole is designed for: 30% of the screen height. */
const PHONE_BAND = 0.3;

/**
 * The hole's centre as a share of the canvas (x from the left, y from the TOP)
 * and its size relative to the hero framing, per layout and screen shape. Wide screens put the words on the left and the
 * hole to the right; phones keep the hole near the top, above the pinned card.
 */
export function holePlace(
  layout: HoleLayout,
  wide: boolean,
  band: number | null = null
): { x: number; y: number; scale: number } {
  if (wide) return layout === "hero" ? { x: 0.5, y: 0.47, scale: 1 } : { x: 0.67, y: 0.5, scale: 1 };
  if (layout === "hero") return { x: 0.5, y: 0.42, scale: 1 };
  // Phones: the step's card is pinned to the bottom, so the hole goes in the
  // band above it, centred, and shrinks with the band (a 30%-tall band fits it
  // at 60% of the hero size; never below 38%).
  const free = band ?? PHONE_BAND;
  return {
    x: 0.5,
    y: Math.max(0.07, free / 2),
    scale: Math.min(0.6, Math.max(0.38, (free / PHONE_BAND) * 0.6)),
  };
}

