/**
 * Pure state helpers for /browse: what a filter change does to the params.
 * No React, no clock (dates come in as "YYYY-MM-DD"), so every rule is testable.
 */
import type { DiscoverParams } from "@/lib/discover";
import { discoverResultsQuery } from "@/lib/discover-results";
import { runtimeChoices, DECADE_CHOICES, type MediaKind } from "./options";

export type BrowseParams = Partial<DiscoverParams> & { media_type: MediaKind };

export const DEFAULT_SORT = "popularity.desc";

export function toIds(value: number | number[] | undefined): number[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

/** Codes of a pipe-joined list ("0|3" → ["0","3"]). */
export function toCodes(value: string | undefined): string[] {
  return value ? value.split("|").filter(Boolean) : [];
}

export function toggleId(list: number[], id: number): number[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

export function toggleCode(value: string | undefined, code: string): string | undefined {
  const codes = toCodes(value);
  const next = codes.includes(code) ? codes.filter((c) => c !== code) : [...codes, code];
  return next.length > 0 ? next.join("|") : undefined;
}

/** Drop undefined, "", and empty lists so equal filters compare equal. */
export function clean(params: BrowseParams): BrowseParams {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "" || v === false) continue;
    if (Array.isArray(v) && v.length === 0) continue;
    out[k] = v;
  }
  if (!out.with_genres) delete out.genre_mode;
  // A region only matters with a service or availability picked.
  if (!out.with_watch_providers && !out.with_watch_monetization_types) delete out.watch_region;
  return out as BrowseParams;
}

/** Same server request (library hides aside). */
export function sameRequest(a: BrowseParams, b: BrowseParams): boolean {
  return discoverResultsQuery(a, 1) === discoverResultsQuery(b, 1);
}

// ---------------------------------------------------------------- genres

export type GenreState = "include" | "exclude" | "off";

export function genreState(params: BrowseParams, id: number): GenreState {
  if (toIds(params.with_genres).includes(id)) return "include";
  if (toIds(params.without_genres).includes(id)) return "exclude";
  return "off";
}

/** One tap: off → include → exclude → off. */
export function cycleGenre(params: BrowseParams, id: number): BrowseParams {
  const state = genreState(params, id);
  const included = toIds(params.with_genres).filter((g) => g !== id);
  const excluded = toIds(params.without_genres).filter((g) => g !== id);
  if (state === "off") included.push(id);
  if (state === "include") excluded.push(id);
  return clean({ ...params, with_genres: included, without_genres: excluded });
}

// ---------------------------------------------------------------- years

/** Set a release-year range; clears a single year and any exact date window. */
export function setYears(params: BrowseParams, gte?: number, lte?: number): BrowseParams {
  return clean({
    ...params,
    year: undefined,
    year_gte: gte,
    year_lte: lte,
    "primary_release_date.gte": undefined,
    "primary_release_date.lte": undefined,
    "first_air_date.gte": undefined,
    "first_air_date.lte": undefined,
  });
}

/** The exact date window (from a quick pick like New releases), for either media type. */
export function dateWindow(params: BrowseParams): { from?: string; to?: string } {
  return {
    from: params["primary_release_date.gte"] ?? params["first_air_date.gte"],
    to: params["primary_release_date.lte"] ?? params["first_air_date.lte"],
  };
}

export function yearRange(params: BrowseParams): { gte?: number; lte?: number } {
  if (params.year) return { gte: params.year, lte: params.year };
  return { gte: params.year_gte, lte: params.year_lte };
}

export function decadeKey(params: BrowseParams): string | null {
  const { gte, lte } = yearRange(params);
  if (gte === undefined && lte === undefined) return null;
  return DECADE_CHOICES.find((d) => d.gte === gte && d.lte === lte)?.key ?? null;
}

// ---------------------------------------------------------------- runtime

export function runtimeKey(params: BrowseParams): string | null {
  const gte = params["with_runtime.gte"];
  const lte = params["with_runtime.lte"];
  if (gte === undefined && lte === undefined) return null;
  return runtimeChoices(params.media_type).find((c) => c.gte === gte && c.lte === lte)?.key ?? null;
}

export function setRuntime(params: BrowseParams, key: string | null): BrowseParams {
  const choice = key ? runtimeChoices(params.media_type).find((c) => c.key === key) : undefined;
  return clean({ ...params, "with_runtime.gte": choice?.gte, "with_runtime.lte": choice?.lte });
}

/** A free runtime range from the slider or the minute inputs (minutes; undefined = open end). */
export function setRuntimeRange(params: BrowseParams, gte?: number, lte?: number): BrowseParams {
  return clean({
    ...params,
    "with_runtime.gte": gte && gte > 0 ? gte : undefined,
    "with_runtime.lte": lte,
  });
}

// ---------------------------------------------------------------- score

export function scoreRange(params: BrowseParams): { gte?: number; lte?: number } {
  return { gte: params["vote_average.gte"], lte: params["vote_average.lte"] };
}

/** TMDB average score, 0 to 10. The ends of the scale mean "no limit". */
export function setScore(params: BrowseParams, gte?: number, lte?: number): BrowseParams {
  return clean({
    ...params,
    "vote_average.gte": gte && gte > 0 ? gte : undefined,
    "vote_average.lte": lte !== undefined && lte < 10 ? lte : undefined,
  });
}

// ---------------------------------------------------------------- services

/** Services and availability need a region; pin the viewer's when one is first picked. */
export function withRegion(params: BrowseParams, region: string): BrowseParams {
  const needs =
    (params.with_watch_providers?.length ?? 0) > 0 || !!params.with_watch_monetization_types;
  return clean({ ...params, watch_region: needs ? params.watch_region || region : undefined });
}

// ---------------------------------------------------------------- media type

const SORT_TO_TV: Record<string, string> = {
  "primary_release_date.desc": "first_air_date.desc",
  "primary_release_date.asc": "first_air_date.asc",
  "revenue.desc": DEFAULT_SORT,
};
const SORT_TO_MOVIE: Record<string, string> = {
  "first_air_date.desc": "primary_release_date.desc",
  "first_air_date.asc": "primary_release_date.asc",
};

/**
 * Movies ↔ series. Keeps what means the same for both (services, years, score,
 * language, people, keywords); drops what does not (genre ids differ, US ratings
 * differ, runtime is film length vs episode length, studios vs networks).
 */
export function switchMediaType(params: BrowseParams, to: MediaKind): BrowseParams {
  if (params.media_type === to) return params;
  const sort = params.sort_by ?? DEFAULT_SORT;
  const mapped = (to === "tv" ? SORT_TO_TV : SORT_TO_MOVIE)[sort] ?? sort;
  const { from, to: until } = dateWindow(params);
  const dateKeys =
    to === "tv"
      ? { "first_air_date.gte": from, "first_air_date.lte": until }
      : { "primary_release_date.gte": from, "primary_release_date.lte": until };
  return clean({
    ...params,
    media_type: to,
    sort_by: mapped,
    with_genres: undefined,
    without_genres: undefined,
    genre_mode: undefined,
    certification: undefined,
    "with_runtime.gte": undefined,
    "with_runtime.lte": undefined,
    with_companies: undefined,
    with_networks: undefined,
    with_status: undefined,
    with_type: undefined,
    "primary_release_date.gte": undefined,
    "primary_release_date.lte": undefined,
    "first_air_date.gte": undefined,
    "first_air_date.lte": undefined,
    ...dateKeys,
  });
}

/** Everything off but the media type and sort. */
export function clearFilters(params: BrowseParams): BrowseParams {
  return { media_type: params.media_type, sort_by: params.sort_by ?? DEFAULT_SORT };
}

/** How many filters are on (each picked value of a list counts once). */
export function activeFilterCount(params: BrowseParams): number {
  let n = 0;
  n += toIds(params.with_genres).length + toIds(params.without_genres).length;
  n +=
    (params.with_watch_providers?.length ?? 0) +
    toCodes(params.with_watch_monetization_types).length;
  n += toIds(params.with_keywords).length;
  n += (params.with_cast?.length ?? 0) + (params.with_crew?.length ?? 0);
  n += (params.with_companies?.length ?? 0) + (params.with_networks?.length ?? 0);
  n += toCodes(params.with_status).length + toCodes(params.with_type).length;
  n += toCodes(params.certification).length;
  const { from, to } = dateWindow(params);
  if (params.year || params.year_gte || params.year_lte || from || to) n++;
  if (params["vote_average.gte"] || params["vote_average.lte"] !== undefined) n++;
  if (params["vote_count.gte"]) n++;
  if (params["vote_count.lte"]) n++;
  if (params["with_runtime.gte"] || params["with_runtime.lte"]) n++;
  if (params.with_original_language) n++;
  if (params.with_origin_country) n++;
  if (params.hideWatched) n++;
  if (params.hideWatchlist) n++;
  if (params.hideDisliked) n++;
  return n;
}
