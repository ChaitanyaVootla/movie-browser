/**
 * Maps a look's generic layer settings onto the FILM (texture) layer.
 *
 * - intensity (0-1.5, 1 = today): the picture's treatment is mixed with the
 *   untreated picture (out = i * treated + (1 - i) * source; above 1 it
 *   extrapolates), CSS-function treatments scale their amounts, overlays scale
 *   their opacity. 0 = identity filter ("none") and no overlays.
 * - speed (0.25-2, 1 = today): flicker, band, refresh and glitch-burst rates.
 *
 * `undefined` settings reproduce today's output exactly: same filter strings,
 * no extra SVG primitive, no inline CSS variables.
 */
import type { Texture } from "@/lib/title-fx/catalog";
import type { LayerSettings } from "@/lib/title-looks/types";

export interface FilmTuning {
  /** 0-1.5, 1 = today. */
  intensity: number;
  /** 0.25-2, 1 = today. */
  speed: number;
}

export const FILM_DEFAULT: FilmTuning = { intensity: 1, speed: 1 };

const INTENSITY_MAX = 1.5;
const SPEED_MIN = 0.25;
const SPEED_MAX = 2;

function finiteOr(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function filmTuning(settings: LayerSettings | undefined): FilmTuning {
  const intensity = Math.min(INTENSITY_MAX, Math.max(0, finiteOr(settings?.intensity, 1)));
  const speed = Math.min(SPEED_MAX, Math.max(SPEED_MIN, finiteOr(settings?.speed, 1)));
  return { intensity, speed };
}

export function isFilmOff(t: FilmTuning): boolean {
  return t.intensity <= 0;
}

/** Textures whose treatment is an SVG filter on the picture (film-filters.tsx). */
export const SVG_TREATED: ReadonlySet<Texture> = new Set<Texture>(["grain", "vhs", "crt", "halftone", "paper", "chromatic"]);

/** A CSS filter-function treatment: each function is identity at 0 and today's amount at 1. */
type FnTreatment = ReadonlyArray<readonly [name: string, identity: number, today: number]>;

const SEPIA: FnTreatment = [
  ["sepia", 0, 0.4],
  ["saturate", 1, 0.8],
  ["contrast", 1, 0.94],
  ["brightness", 1, 1.04],
];
/** What browsers without dependable SVG filters on HTML get (CSS functions only). */
const PLAIN: Partial<Record<Texture, FnTreatment>> = {
  vhs: [
    ["saturate", 1, 0.8],
    ["contrast", 1, 0.95],
    ["brightness", 1, 1.03],
  ],
  paper: [
    ["sepia", 0, 0.08],
    ["contrast", 1, 0.97],
    ["brightness", 1, 1.02],
  ],
  sepia: SEPIA,
};

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function fnFilter(fns: FnTreatment, intensity: number): string {
  return fns
    .map(([name, identity, today]) => `${name}(${round(Math.max(0, identity + (today - identity) * intensity))})`)
    .join(" ");
}

/**
 * The `filter` value for the hero picture. "" = no treatment for this kind;
 * "none" = intensity 0 (an explicit identity).
 */
export function treatmentFilter(kind: Texture, filterId: string, svg: boolean, t: FilmTuning): string {
  if (isFilmOff(t)) return "none";
  if (svg && SVG_TREATED.has(kind)) return `url(#${filterId})`;
  if (kind === "sepia") return fnFilter(SEPIA, t.intensity);
  const plain = PLAIN[kind];
  return plain ? fnFilter(plain, t.intensity) : "";
}

/**
 * The final feComposite that mixes an SVG treatment with the source by
 * intensity: out = k2 * treated + k3 * source, k2 + k3 = 1 (alpha stays 1).
 * Null at intensity 1: today's filter, nothing added.
 */
export function mixCoefficients(intensity: number): { k2: number; k3: number } | null {
  if (intensity === 1) return null;
  return { k2: round(intensity), k3: round(1 - intensity) };
}

/**
 * CSS variables for the overlays; none at default. --film-o fades all overlays
 * (root opacity, at most 1), --film-boost strengthens the static ones above 1,
 * --film-speed divides animation durations.
 */
export function overlayVars(t: FilmTuning): Record<string, string> | undefined {
  if (t.intensity === 1 && t.speed === 1) return undefined;
  return {
    "--film-o": String(round(Math.min(1, t.intensity))),
    "--film-boost": String(round(Math.max(1, t.intensity))),
    "--film-speed": String(round(t.speed)),
  };
}

/** A wait between events (glitch bursts) at this speed. Speed is clamped, never 0. */
export function scaleDelay(ms: number, t: FilmTuning): number {
  return ms / Math.max(SPEED_MIN, t.speed);
}
