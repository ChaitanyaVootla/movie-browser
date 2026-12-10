/**
 * The parts of a title look that individual kinds read (as opposed to the
 * engine-wide settings in ./settings.ts): the color choice, the rain slant,
 * the built-in mist switch, and the vertical band. Pure functions, no canvas,
 * no kinds import (the kinds import this file), so they are unit-tested
 * directly.
 */

import type { LayerSettings } from "@/lib/title-looks/types";
import type { FxColors, Rgb3 } from "./types";
import { clamp, mix, WHITE } from "./util";

/** What a kind is told about its look at create time. */
export interface KindLook {
  /** The look's `color` (undefined = the kind's own default palette). */
  color: LayerSettings["color"];
  /** The kind's built-in mist or haze sheets (rain, sand). Default true. */
  mist: boolean;
  /** The look's wind in degrees, or null. Slant kinds (rain) read it as degrees off vertical. */
  wind: number | null;
}

export const DEFAULT_LOOK: KindLook = { color: undefined, mist: true, wind: null };

// ---------------------------------------------------------------- rain color

/** Today's rain: blue-grey with 12% of the page's secondary. */
export const RAIN_GREY: Rgb3 = [196, 212, 236];
/** Backlit rain: gold-white, as in a lamp or a spotlight behind the drops. */
export const RAIN_WARM: Rgb3 = [255, 208, 128];
/** Cold rain: blue-white. */
export const RAIN_COOL: Rgb3 = [198, 222, 255];

/**
 * The rain streak color for a look's `color`. No color and "white" are
 * today's rain exactly (for "white" the engine's secondary is the white tint,
 * so the 12% mix is unchanged). The others really tint the streaks: "warm"
 * gold-white, "cool" blue-white, "accent"/"secondary" the page's color, kept
 * light so it still reads as water.
 *
 * `c` is the colors the kind was built with (settingsColors: with a chosen
 * page color, both roles hold it).
 */
export function rainColor(color: LayerSettings["color"], c: FxColors): Rgb3 {
  switch (color) {
    case "warm":
      return RAIN_WARM;
    case "cool":
      return RAIN_COOL;
    case "accent":
      return mix(c.accent, WHITE, 0.35);
    case "secondary":
      return mix(c.secondary, WHITE, 0.35);
    default:
      return mix(RAIN_GREY, c.secondary, 0.12);
  }
}

/**
 * Warm rain is backlit: brightest near a light at the top of the picture
 * side, darker away from it (and about half strength over the desktop title
 * column). Returns an alpha multiplier, 0.35 (far) .. 1.3 (at the light).
 * The light sits at 70% of the width on desktop (the picture side), 60% on
 * the stacked phone hero, just above the top edge.
 */
export function backlight(x: number, y: number, w: number, h: number, desktop: boolean): number {
  const lx = w * (desktop ? 0.7 : 0.6);
  const ly = -0.05 * h;
  const dx = x - lx;
  const dy = y - ly;
  const r = 1.1 * Math.max(w, h);
  const f = clamp(1 - Math.sqrt(dx * dx + dy * dy) / r, 0, 1);
  return 0.35 + 0.95 * f * Math.sqrt(f);
}

// ---------------------------------------------------------------- rain slant

/** The steepest slant a look can ask of rain, degrees off vertical. */
export const RAIN_MAX_SLANT = 50;

/**
 * The rain's slant in radians off vertical (positive = falling to the right,
 * top-left to bottom-right; negative = falling to the left), before the
 * scroll lean. `gust` is 0..1.
 *
 * No wind: today's 0.1 + 0.2 gust (always to the right). With a wind, the
 * wind IS the mean slant (clamped to +-50 degrees) and gusts swing it 0.1 rad
 * either side, steeper in the wind's own direction. A wind of 12 degrees is
 * today's range exactly (0.11-0.31 rad); 0 is straight down with no swing.
 */
export function rainSlant(windDeg: number | null, gust: number): number {
  if (windDeg === null) return 0.1 + 0.2 * gust;
  const w = (clamp(windDeg, -RAIN_MAX_SLANT, RAIN_MAX_SLANT) * Math.PI) / 180;
  return w + Math.sign(w) * 0.2 * (gust - 0.5);
}

/** The unit fall direction for a slant angle: x across, y down. */
export function slantVector(ang: number): { x: number; y: number } {
  return { x: Math.sin(ang), y: Math.cos(ang) };
}

/**
 * How far past the upwind edge rain spawns so a slanted fall still covers
 * the whole canvas: today's 0.45 of the height with no wind, more for a
 * steep wind (the tangent of its steepest gust), capped at 2 heights.
 * Returns [left, right] spawn bounds in px.
 */
export function rainSpawnSpan(windDeg: number | null, w: number, h: number): [number, number] {
  if (windDeg === null) return [-h * 0.45, w + 20];
  const base = (Math.abs(clamp(windDeg, -RAIN_MAX_SLANT, RAIN_MAX_SLANT)) * Math.PI) / 180;
  const reach = h * clamp(Math.tan(base + 0.2), 0.45, 2);
  return windDeg >= 0 ? [-reach, w + 20] : [-20, w + reach];
}

// ---------------------------------------------------------------- confetti

export interface ConfettiColor {
  col: Rgb3;
  metal: boolean;
}

const GOLD_FOIL: Rgb3 = [226, 184, 92];
const SILVER_FOIL: Rgb3 = [196, 202, 214];
const pastel = (col: Rgb3) => mix(col, WHITE, 0.3);

/**
 * Confetti's pieces for a look's `color`. No color: today's party mix (the
 * page's two colors as pastel paper, gold and silver foil, pink, blue, mint).
 * A color LIMITS the mix: "warm" is gold and cream only, "white" white and
 * silver, "cool" ice blue and silver, "accent"/"secondary" that page color
 * as paper and foil in a few tints. Pieces alternate square and long by
 * index, so keep at least two entries.
 */
export function confettiColors(color: LayerSettings["color"], c: FxColors): ConfettiColor[] {
  switch (color) {
    case "warm":
      return [
        { col: GOLD_FOIL, metal: true },
        { col: [252, 232, 190], metal: false }, // cream
        { col: [236, 206, 132], metal: true }, // pale gold foil
        { col: [238, 198, 112], metal: false }, // gold paper
      ];
    case "white":
      return [
        { col: SILVER_FOIL, metal: true },
        { col: [246, 246, 250], metal: false },
        { col: [226, 228, 236], metal: true },
        { col: [236, 236, 242], metal: false },
      ];
    case "cool":
      return [
        { col: SILVER_FOIL, metal: true },
        { col: [204, 224, 255], metal: false },
        { col: [170, 198, 240], metal: true },
        { col: [236, 242, 255], metal: false },
      ];
    case "accent":
    case "secondary": {
      const k = color === "accent" ? c.accent : c.secondary;
      return [
        { col: k, metal: true },
        { col: pastel(k), metal: false },
        { col: mix(k, WHITE, 0.15), metal: true },
        { col: mix(k, WHITE, 0.55), metal: false },
      ];
    }
    default:
      return [
        { col: pastel(c.accent), metal: false },
        { col: pastel(c.secondary), metal: false },
        { col: GOLD_FOIL, metal: true },
        { col: SILVER_FOIL, metal: true },
        { col: [255, 176, 208], metal: false },
        { col: [156, 212, 255], metal: false },
        { col: [168, 236, 204], metal: false },
      ];
  }
}

// ---------------------------------------------------------------- band

export interface Band {
  /** Top of the band, share of the hero (canvas) height from the top, 0..1. */
  from: number;
  /** Bottom of the band, 0..1, greater than `from`. */
  to: number;
}

/** The feather at a band's inner edges, share of height (smaller for a thin band). */
export const BAND_FEATHER = 0.08;

/**
 * A look's band, clamped. Null (the whole height, today) when unset, not
 * finite, empty or inverted, or when it covers the whole height anyway.
 */
export function resolveBand(b: LayerSettings["band"]): Band | null {
  if (!b || !Number.isFinite(b.from) || !Number.isFinite(b.to)) return null;
  const from = clamp(b.from, 0, 1);
  const to = clamp(b.to, 0, 1);
  if (to - from < 0.05) return null;
  if (from <= 0 && to >= 1) return null;
  return { from, to };
}

const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;

/**
 * The CSS mask (a vertical linear gradient) that limits a layer to its band,
 * with feathered inner edges: nothing outside [from, to], full strength from
 * from + feather to to - feather. A canvas edge (0 or 1) gets no feather.
 * Null = no mask. Applied to the layer's canvas, so it costs no per-frame
 * work (the compositor applies it).
 */
export function bandMask(band: Band | null): string | null {
  if (!band) return null;
  const f = Math.min(BAND_FEATHER, (band.to - band.from) / 3);
  const stops: string[] = [];
  if (band.from > 0) stops.push(`transparent ${pct(band.from)}`, `#000 ${pct(band.from + f)}`);
  else stops.push("#000 0%");
  if (band.to < 1) stops.push(`#000 ${pct(band.to - f)}`, `transparent ${pct(band.to)}`);
  else stops.push("#000 100%");
  return `linear-gradient(to bottom, ${stops.join(", ")})`;
}

/** The band's opacity at a height share y (0 top .. 1 bottom): the mask as a number, for tests and tools. */
export function bandAlpha(band: Band | null, y: number): number {
  if (!band) return 1;
  const f = Math.min(BAND_FEATHER, (band.to - band.from) / 3);
  const top = band.from > 0 ? clamp((y - band.from) / f, 0, 1) : y >= 0 ? 1 : 0;
  const bottom = band.to < 1 ? clamp((band.to - y) / f, 0, 1) : y <= 1 ? 1 : 0;
  return Math.min(top, bottom);
}

// ---------------------------------------------------------------- petals

/**
 * Petal colours for a look's `color`. No color: today's blossom pinks (one tinted by
 * the page accent). A color REPLACES the pinks: "warm" is marigold orange and gold
 * (Coco), "white" white blossom, "cool" pale lilac, "accent"/"secondary" that page
 * color in three tints. Always three entries (each gets a front and a paler back face).
 */
export function petalColors(color: LayerSettings["color"], c: FxColors): Rgb3[] {
  switch (color) {
    case "warm":
      return [[255, 140, 24], [255, 176, 52], [236, 112, 18]];
    case "white":
      return [[255, 252, 246], [246, 240, 236], [236, 232, 240]];
    case "cool":
      return [[214, 206, 255], [232, 226, 255], [196, 206, 246]];
    case "accent":
    case "secondary": {
      const k = color === "accent" ? c.accent : c.secondary;
      return [k, mix(k, WHITE, 0.25), mix(k, WHITE, 0.5)];
    }
    default:
      return [[255, 192, 212], [255, 222, 232], mix(c.accent, [255, 200, 220], 0.6)];
  }
}
