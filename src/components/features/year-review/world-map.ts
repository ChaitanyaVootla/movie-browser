import type { Feature, FeatureCollection, MultiLineString, MultiPolygon, Polygon } from "geojson";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, GeometryObject, Topology } from "topojson-specification";

/*
 * SPIKE: the world map behind the year-in-review globe.
 *
 * Data: Natural Earth 1:10m "Admin 0 countries, India point of view"
 * (ne_10m_admin_0_countries_ind, public domain, naturalearthdata.com), taken
 * from github.com/nvkelso/natural-earth-vector. It draws Jammu and Kashmir,
 * Ladakh with Aksai Chin, and Arunachal Pradesh as part of India.
 * world-ind.test.ts pins that outline; never swap the file without running it.
 *
 * public/data/world-ind.json was built with mapshaper (one-off, via npx):
 *   -each 'iso = (ISO_A2_EH == "-99" || ["CLP","BRI","IOA","CSI","ATC"].indexOf(ADM0_A3) > -1)
 *            ? "" : ISO_A2_EH, name = NAME'
 *   -filter-fields iso,name -rename-layers countries
 *   -simplify weighted 7% keep-shapes -clean
 *   -o format=topojson quantization=20000
 * ISO_A2_EH already carries FR and NO (plain ISO_A2 is -99 for both). The five
 * blanked units are specks that share a parent's code (Clipperton, Coral Sea
 * Islands and so on); they stay on the map as land without a code.
 */

export const WORLD_MAP_URL = "/data/world-ind.json";

export interface CountryProps {
  /** ISO 3166-1 alpha-2, or "" for the few units Natural Earth gives no code. */
  iso: string;
  name: string;
}

export type CountryFeature = Feature<Polygon | MultiPolygon, CountryProps>;

export interface WorldMap {
  countries: CountryFeature[];
  byCode: Map<string, CountryFeature>;
  /** Shared borders only (no coastlines), as one geometry. */
  borders: MultiLineString;
}

type RawProps = Record<string, unknown>;
type WorldTopology = Topology<{ countries: GeometryCollection<RawProps> }>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isWorldTopology(value: unknown): value is WorldTopology {
  if (!isRecord(value) || value.type !== "Topology" || !Array.isArray(value.arcs)) return false;
  if (!isRecord(value.objects)) return false;
  const layer = value.objects.countries;
  return isRecord(layer) && layer.type === "GeometryCollection" && Array.isArray(layer.geometries);
}

/** A polygon feature with the two properties we ship, or null for anything else. */
function toCountryFeature(candidate: FeatureCollection["features"][number]): CountryFeature | null {
  const { geometry, properties } = candidate;
  if (!geometry || (geometry.type !== "Polygon" && geometry.type !== "MultiPolygon")) return null;
  if (!isRecord(properties)) return null;
  const { iso, name } = properties;
  if (typeof iso !== "string" || typeof name !== "string") return null;
  return { type: "Feature", geometry, properties: { iso, name } };
}

/** Guard and decode the fetched TopoJSON. Null when it is not the file we expect. */
export function parseWorldMap(raw: unknown): WorldMap | null {
  if (!isWorldTopology(raw)) return null;
  try {
    const layer = raw.objects.countries;
    const collection = feature(raw, layer);
    // Simplification leaves a couple of reefs with no geometry; drop them.
    const countries: CountryFeature[] = [];
    for (const candidate of collection.features) {
      const country = toCountryFeature(candidate);
      if (country) countries.push(country);
    }
    if (countries.length === 0) return null;

    const byCode = new Map<string, CountryFeature>();
    for (const country of countries) {
      if (country.properties.iso) byCode.set(country.properties.iso, country);
    }

    const borders = mesh(raw, layer, (a: GeometryObject, b: GeometryObject) => a !== b);
    return { countries, byCode, borders };
  } catch {
    return null;
  }
}

/* ───────────── Colour: one hue, lightness by film count ───────────── */

export interface Oklch {
  l: number;
  c: number;
  h: number;
}

const OKLCH_PATTERN = /oklch\(\s*([\d.]+)(%?)\s+([\d.]+)(%?)\s+([\d.]+)(?:deg)?/i;

/** Parse an `oklch(L C H)` CSS value (the form `--viz-1` is declared in). */
export function parseOklch(value: string): Oklch | null {
  const match = OKLCH_PATTERN.exec(value);
  if (!match) return null;
  const [, lRaw = "", lUnit, cRaw = "", cUnit, hRaw = ""] = match;
  const l = Number(lRaw) / (lUnit === "%" ? 100 : 1);
  const c = Number(cRaw) * (cUnit === "%" ? 0.004 : 1);
  const h = Number(hRaw);
  return [l, c, h].every(Number.isFinite) ? { l, c, h } : null;
}

function gamma(linear: number): number {
  const v = linear <= 0.0031308 ? 12.92 * linear : 1.055 * Math.pow(linear, 1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, v)) * 255);
}

/** OKLCH to 8-bit sRGB (clipped), so the canvas never depends on oklch() support. */
export function oklchToRgb({ l, c, h }: Oklch): [number, number, number] {
  const hue = (h * Math.PI) / 180;
  const a = c * Math.cos(hue);
  const b = c * Math.sin(hue);
  const lp = Math.pow(l + 0.3963377774 * a + 0.2158037573 * b, 3);
  const mp = Math.pow(l - 0.1055613458 * a - 0.0638541728 * b, 3);
  const sp = Math.pow(l - 0.0894841775 * a - 1.291485548 * b, 3);
  return [
    gamma(4.0767416621 * lp - 3.3077115913 * mp + 0.2309699292 * sp),
    gamma(-1.2684380046 * lp + 2.6097574011 * mp - 0.3413193965 * sp),
    gamma(-0.0041960863 * lp - 0.7034186147 * mp + 1.707614701 * sp),
  ];
}

export function rgbCss([r, g, b]: [number, number, number], alpha = 1): string {
  return alpha >= 1 ? `rgb(${r} ${g} ${b})` : `rgb(${r} ${g} ${b} / ${alpha})`;
}

/**
 * Sequential ramp on the base hue: dim and deep for the fewest films, light for
 * the most. Chroma peaks mid-ramp and eases off at the light end to stay in sRGB.
 */
export function rampColor(base: Oklch, level: number): [number, number, number] {
  const t = Math.min(1, Math.max(0, level));
  const chroma = t < 0.5 ? 0.7 + 0.6 * t : 1 - (t - 0.5) * 1.1;
  return oklchToRgb({ l: 0.3 + 0.58 * t, c: base.c * chroma, h: base.h });
}

/**
 * Position of a count on the ramp, 0 to 1. Log scale: film output spans two
 * orders of magnitude, and a linear ramp would leave every country but the top
 * few at the dark end. The globe colours each country by its `filmCount` with
 * this (globe-scene.ts).
 */
export function countLevel(count: number, min: number, max: number): number {
  if (count <= 0 || max <= 0) return 0;
  const low = Math.log(Math.max(1, min));
  const high = Math.log(Math.max(1, max));
  if (high <= low) return 1;
  return Math.min(1, Math.max(0, (Math.log(Math.max(1, count)) - low) / (high - low)));
}

/** What the globe and the country list share for one country. Plain data only. */
export interface GlobeCountry {
  code: string;
  name: string;
  /** The country's own cinema releases of the year, as listed on TMDB (definitions.ts). */
  filmCount: number;
  /** `/country/{slug}/{year}`, or null when the country has too few films for a page. */
  pageHref: string | null;
  topTitle: string | null;
  topHref: string | null;
}
