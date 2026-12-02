import { geoArea, geoCentroid, geoDistance, geoInterpolate } from "d3-geo";
import type { Polygon } from "geojson";
import { packLines, packPolygons, type PackedShape } from "./globe-raster";
import {
  countLevel,
  oklchToRgb,
  parseOklch,
  rampColor,
  rgbCss,
  type CountryFeature,
  type GlobeCountry,
  type WorldMap,
} from "./world-map";

/*
 * SPIKE: what the year-in-review globe draws (the scene and its colours) and
 * the mutable state its frame loop runs on. No DOM events here; see
 * globe-controller.ts for the loop and world-globe.tsx for the React side.
 */

export type LonLat = [number, number];

/** Sphere radius as a share of half the canvas; the rest is room for the glow. */
export const RADIUS_SHARE = 0.88;
export const AUTO_DEG_PER_MS = 0.0045; // one turn in about 80 seconds
export const FLY_MS = 900;
export const RESUME_AFTER_FLY_MS = 4000;
export const RESUME_AFTER_TOUCH_MS = 2500;
export const MAX_TILT = 75;
export const TAP_SLOP_PX = 6;
const SMALL_AREA_SR = 0.0015; // about 60,000 km2: Hong Kong, Israel, Belgium
export const SMALL_HIT_PX = 12;

export const LAND = "#1d2128";
export const BORDER = "rgb(3 5 9 / 0.85)";
export const GRATICULE = "rgb(255 255 255 / 0.07)";

export interface DataCountry {
  code: string;
  feature: CountryFeature;
  /** The same rings, packed for drawing. */
  shape: PackedShape;
  fill: { color: string; alpha: number };
  /** Centroid of the largest landmass, so France is France and not the mid-Atlantic. */
  centre: LonLat;
  /** Farthest vertex from `centre`, in radians. A cheap reject before geoContains. */
  reach: number;
  small: boolean;
}

export interface Scene {
  /** Every country without a count, as one shape. */
  land: PackedShape;
  data: DataCountry[];
  byCode: Map<string, DataCountry>;
  /** Shared borders (no coastlines). */
  borders: PackedShape;
}

export interface Palette {
  fill: (level: number) => { color: string; alpha: number };
  glow: (alpha: number) => string;
  ocean: [string, string];
  highlight: string;
  legend: string;
}

export interface Motion {
  /** Projection rotation: [lambda, phi]. The view centre is its negation. */
  rotation: LonLat;
  /** Degrees per millisecond, left over from a drag. */
  velocity: LonLat;
  drag: {
    id: number;
    x: number;
    y: number;
    startX: number;
    startY: number;
    moved: boolean;
    lastT: number;
  } | null;
  fly: { path: (t: number) => LonLat; start: number | null } | null;
  hovering: boolean;
  /** Last mouse position waiting for a hit test (done once per frame). */
  pointer: [number, number] | null;
  hovered: string | null;
  selected: string | null;
  /** A list selection that arrived before the map did. */
  pendingFocus: string | null;
  resumeAt: number;
  dirty: boolean;
  size: number;
  reduced: boolean;
  placed: boolean;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function wrapLongitude(value: number): number {
  return ((((value + 180) % 360) + 360) % 360) - 180;
}

export function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function polygonsOf(feature: CountryFeature): Polygon["coordinates"][] {
  return feature.geometry.type === "Polygon"
    ? [feature.geometry.coordinates]
    : feature.geometry.coordinates;
}

function mainCentre(feature: CountryFeature): LonLat {
  let best: Polygon | null = null;
  let bestArea = -1;
  for (const coordinates of polygonsOf(feature)) {
    const polygon: Polygon = { type: "Polygon", coordinates };
    const area = geoArea(polygon);
    if (area > bestArea) {
      best = polygon;
      bestArea = area;
    }
  }
  return geoCentroid(best ?? feature);
}

function reachOf(feature: CountryFeature, centre: LonLat): number {
  let reach = 0;
  for (const polygon of polygonsOf(feature)) {
    for (const position of polygon[0] ?? []) {
      const [lon, lat] = position;
      if (lon === undefined || lat === undefined) continue;
      reach = Math.max(reach, geoDistance(centre, [lon, lat]));
    }
  }
  return reach;
}

export function readPalette(element: HTMLElement): Palette {
  const computed = getComputedStyle(element);
  const rawBase = computed.getPropertyValue("--viz-1").trim();
  const highlight = computed.getPropertyValue("--yr-bulb").trim() || "rgb(255 255 255)";
  const base = parseOklch(rawBase);

  if (!base) {
    // The token is not in oklch form: keep its colour and ramp by opacity instead.
    const color = rawBase || "rgb(255 255 255)";
    return {
      fill: (level) => ({ color, alpha: 0.25 + 0.75 * clamp(level, 0, 1) }),
      glow: (alpha) => `rgb(255 255 255 / ${alpha * 0.6})`,
      ocean: ["#10141c", "#05070a"],
      highlight,
      legend: `linear-gradient(to right, transparent, ${color})`,
    };
  }

  const glow = oklchToRgb({ l: 0.74, c: Math.min(base.c, 0.12), h: base.h });
  return {
    fill: (level) => ({ color: rgbCss(rampColor(base, level)), alpha: 1 }),
    glow: (alpha) => rgbCss(glow, alpha),
    ocean: [
      rgbCss(oklchToRgb({ l: 0.19, c: 0.035, h: base.h })),
      rgbCss(oklchToRgb({ l: 0.09, c: 0.02, h: base.h })),
    ],
    highlight,
    legend: `linear-gradient(to right, ${[0, 0.25, 0.5, 0.75, 1]
      .map((level) => rgbCss(rampColor(base, level)))
      .join(", ")})`,
  };
}

/** Each covered country is filled by its film count, on a log scale (`countLevel`). */
export function buildScene(map: WorldMap, countries: GlobeCountry[], palette: Palette): Scene {
  const counts = countries.map((country) => country.filmCount).filter((count) => count > 0);
  const min = counts.length > 0 ? Math.min(...counts) : 1;
  const max = counts.length > 0 ? Math.max(...counts) : 1;

  const data: DataCountry[] = [];
  const byCode = new Map<string, DataCountry>();
  for (const country of countries) {
    const feature = map.byCode.get(country.code);
    if (!feature || country.filmCount <= 0) continue;
    const centre = mainCentre(feature);
    const entry: DataCountry = {
      code: country.code,
      feature,
      shape: packPolygons([feature.geometry]),
      fill: palette.fill(countLevel(country.filmCount, min, max)),
      centre,
      reach: reachOf(feature, centre),
      small: geoArea(feature) < SMALL_AREA_SR,
    };
    data.push(entry);
    byCode.set(entry.code, entry);
  }

  return {
    land: packPolygons(
      map.countries
        .filter((feature) => !byCode.has(feature.properties.iso))
        .map((feature) => feature.geometry)
    ),
    data,
    byCode,
    borders: packLines(map.borders.coordinates),
  };
}

export function startFly(motion: Motion, centre: LonLat): void {
  motion.velocity = [0, 0];
  motion.resumeAt = performance.now() + RESUME_AFTER_FLY_MS;
  motion.dirty = true;
  if (motion.reduced) {
    motion.fly = null;
    motion.rotation = [-centre[0], -centre[1]];
    return;
  }
  const from: LonLat = [-motion.rotation[0], -motion.rotation[1]];
  motion.fly = { path: geoInterpolate(from, centre), start: null };
}

export function createMotion(): Motion {
  return {
    rotation: [0, 0],
    velocity: [0, 0],
    drag: null,
    fly: null,
    hovering: false,
    pointer: null,
    hovered: null,
    selected: null,
    pendingFocus: null,
    // Holds still until the map is in and the globe has been placed.
    resumeAt: Number.POSITIVE_INFINITY,
    dirty: true,
    size: 0,
    reduced: false,
    placed: false,
  };
}
