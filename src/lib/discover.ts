/**
 * Discover API types and constants
 */

import { MOVIE_GENRES, TV_GENRES } from "./constants";

// ============================================
// Types
// ============================================

export interface DiscoverParams {
  media_type: "movie" | "tv";
  sort_by?: string;
  page?: number;
  with_genres?: number | number[];
  /** How several `with_genres` combine. Absent = every genre (TMDB `,`); "any" = at least one (`|`). */
  genre_mode?: "any";
  without_genres?: number | number[];
  with_keywords?: number | number[];
  with_original_language?: string;
  with_origin_country?: string;
  with_watch_providers?: number[];
  watch_region?: string;
  /** One or more of flatrate|free|ads|rent|buy, pipe-joined (TMDB ORs them). */
  with_watch_monetization_types?: string;
  /** Production companies (movies), ORed. */
  with_companies?: number[];
  /** TV networks (series), ORed. */
  with_networks?: number[];
  /** TV status codes 0-5, pipe-joined (Returning, Planned, In production, Ended, Canceled, Pilot). */
  with_status?: string;
  /** TV type codes 0-6, pipe-joined (Documentary, News, Miniseries, Reality, Scripted, Talk show, Video). */
  with_type?: string;
  with_cast?: number[];
  with_crew?: number[];
  "vote_average.gte"?: number;
  "vote_average.lte"?: number;
  "vote_count.gte"?: number;
  "vote_count.lte"?: number;
  "with_runtime.gte"?: number;
  "with_runtime.lte"?: number;
  "primary_release_date.gte"?: string;
  "primary_release_date.lte"?: string;
  "first_air_date.gte"?: string;
  "first_air_date.lte"?: string;
  include_adult?: boolean;
  // Certification (age rating) - pipe-separated for multiple (e.g., "G|PG|PG-13")
  certification?: string;
  certification_country?: string;
  // Year filter (simpler than full date range)
  year?: number;
  year_gte?: number;
  year_lte?: number;
  // User library filters (client-side only, not sent to TMDB)
  hideWatched?: boolean;
  hideWatchlist?: boolean;
  hideDisliked?: boolean;
}

export interface DiscoverResponse<T> {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
}

// ============================================
// Constants
// ============================================

export const DEFAULT_DISCOVER_PARAMS: Partial<DiscoverParams> = {
  media_type: "movie",
  sort_by: "popularity.desc",
  include_adult: false,
};

export const SORT_OPTIONS = [
  { value: "popularity.desc", label: "Most popular" },
  { value: "vote_average.desc", label: "Highest rated" },
  { value: "primary_release_date.desc", label: "Newest first" },
  { value: "primary_release_date.asc", label: "Oldest first" },
  { value: "vote_count.desc", label: "Most voted" },
  { value: "revenue.desc", label: "Highest grossing" },
  { value: "vote_average.asc", label: "Lowest rated" },
  { value: "popularity.asc", label: "Least popular" },
] as const;

export const TV_SORT_OPTIONS = [
  { value: "popularity.desc", label: "Most popular" },
  { value: "vote_average.desc", label: "Highest rated" },
  { value: "first_air_date.desc", label: "Newest first" },
  { value: "first_air_date.asc", label: "Oldest first" },
  { value: "vote_count.desc", label: "Most voted" },
  { value: "vote_average.asc", label: "Lowest rated" },
  { value: "popularity.asc", label: "Least popular" },
] as const;

/**
 * Sorting by score without a vote floor surfaces titles with one 10/10 vote.
 * When the viewer sorts by score and has not set their own minimum, the server
 * applies this one (`toTMDBParams`). Not in the URL, so the floor can change.
 */
export const RATING_SORT_VOTE_FLOOR = { movie: 300, tv: 150 } as const;

// ============================================
// Genre Helpers
// ============================================

export interface Genre {
  id: number;
  name: string;
}

export const MOVIE_GENRE_LIST: Genre[] = Object.entries(MOVIE_GENRES).map(([id, name]) => ({
  id: parseInt(id, 10),
  name,
}));

export const TV_GENRE_LIST: Genre[] = Object.entries(TV_GENRES).map(([id, name]) => ({
  id: parseInt(id, 10),
  name,
}));

export function getGenreById(id: number, mediaType: "movie" | "tv"): Genre | undefined {
  const genres = mediaType === "movie" ? MOVIE_GENRES : TV_GENRES;
  const name = genres[id];
  return name ? { id, name } : undefined;
}

// Popular genres for quick filters and topic variations
export const POPULAR_MOVIE_GENRES: Genre[] = [
  { id: 28, name: "Action" },
  { id: 35, name: "Comedy" },
  { id: 80, name: "Crime" },
  { id: 27, name: "Horror" },
  { id: 878, name: "Science Fiction" },
  { id: 12, name: "Adventure" },
  { id: 18, name: "Drama" },
  { id: 14, name: "Fantasy" },
  { id: 9648, name: "Mystery" },
  { id: 10749, name: "Romance" },
  { id: 53, name: "Thriller" },
  { id: 10752, name: "War" },
];

export const POPULAR_TV_GENRES: Genre[] = [
  { id: 10759, name: "Action & Adventure" },
  { id: 35, name: "Comedy" },
  { id: 10765, name: "Sci-Fi & Fantasy" },
  { id: 18, name: "Drama" },
  { id: 80, name: "Crime" },
  { id: 16, name: "Animation" },
  { id: 99, name: "Documentary" },
  { id: 10751, name: "Family" },
  { id: 9648, name: "Mystery" },
];

// ============================================
// URL Helpers
// ============================================

/**
 * Serialize discover params to URL search params
 * Uses shortened param names for cleaner URLs
 */
export function serializeDiscoverParams(params: Partial<DiscoverParams>): string {
  const searchParams = new URLSearchParams();

  // Helper to serialize array or single value
  const serializeIds = (value: number | number[] | undefined): string | null => {
    if (!value) return null;
    if (Array.isArray(value)) {
      return value.length > 0 ? value.join(",") : null;
    }
    return String(value);
  };

  // Use shorter, more readable URL param names
  if (params.media_type && params.media_type !== "movie") {
    searchParams.set("type", params.media_type);
  }
  if (params.sort_by && params.sort_by !== "popularity.desc") {
    searchParams.set("sort", params.sort_by);
  }
  const genres = serializeIds(params.with_genres);
  if (genres) searchParams.set("genres", genres);
  if (params.genre_mode === "any" && genres) searchParams.set("genre_match", "any");

  const excludeGenres = serializeIds(params.without_genres);
  if (excludeGenres) searchParams.set("exclude_genres", excludeGenres);

  const keywords = serializeIds(params.with_keywords);
  if (keywords) searchParams.set("keywords", keywords);

  const cast = serializeIds(params.with_cast);
  if (cast) searchParams.set("cast", cast);

  const crew = serializeIds(params.with_crew);
  if (crew) searchParams.set("crew", crew);

  const companies = serializeIds(params.with_companies);
  if (companies) searchParams.set("companies", companies);

  const networks = serializeIds(params.with_networks);
  if (networks) searchParams.set("networks", networks);
  if (params.with_original_language) {
    searchParams.set("language", params.with_original_language);
  }
  if (params.with_origin_country) {
    searchParams.set("country", params.with_origin_country);
  }
  if (params.with_status) searchParams.set("status", params.with_status);
  if (params.with_type) searchParams.set("tv_type", params.with_type);
  if (params["vote_average.gte"]) {
    searchParams.set("min_rating", String(params["vote_average.gte"]));
  }
  if (params["vote_average.lte"] !== undefined && params["vote_average.lte"] < 10) {
    searchParams.set("max_rating", String(params["vote_average.lte"]));
  }
  if (params["vote_count.gte"]) {
    searchParams.set("min_votes", String(params["vote_count.gte"]));
  }
  if (params["vote_count.lte"]) {
    searchParams.set("max_votes", String(params["vote_count.lte"]));
  }

  // Runtime filters
  if (params["with_runtime.gte"] || params["with_runtime.lte"]) {
    const min = params["with_runtime.gte"] || 0;
    const max = params["with_runtime.lte"] || 999;
    searchParams.set("runtime", `${min}-${max}`);
  }

  // Watch providers
  const providers = serializeIds(params.with_watch_providers);
  if (providers) {
    searchParams.set("providers", providers);
  }
  if (params.watch_region) {
    searchParams.set("region", params.watch_region);
  }
  if (params.with_watch_monetization_types) {
    searchParams.set("availability", params.with_watch_monetization_types);
  }

  // Date range filters
  if (params["primary_release_date.gte"]) {
    searchParams.set("release_from", params["primary_release_date.gte"]);
  }
  if (params["primary_release_date.lte"]) {
    searchParams.set("release_to", params["primary_release_date.lte"]);
  }
  if (params["first_air_date.gte"]) {
    searchParams.set("air_from", params["first_air_date.gte"]);
  }
  if (params["first_air_date.lte"]) {
    searchParams.set("air_to", params["first_air_date.lte"]);
  }

  // Year filters
  if (params.year) {
    searchParams.set("year", String(params.year));
  }
  if (params.year_gte) {
    searchParams.set("year_from", String(params.year_gte));
  }
  if (params.year_lte) {
    searchParams.set("year_to", String(params.year_lte));
  }

  // Certification
  if (params.certification) {
    searchParams.set("cert", params.certification);
  }

  // User library filters
  if (params.hideWatched) {
    searchParams.set("hide_watched", "1");
  }
  if (params.hideWatchlist) {
    searchParams.set("hide_watchlist", "1");
  }
  if (params.hideDisliked) {
    searchParams.set("hide_disliked", "1");
  }

  if (params.page && params.page > 1) {
    searchParams.set("page", String(params.page));
  }

  return searchParams.toString();
}

export const MONETIZATION_CODES = ["flatrate", "free", "ads", "rent", "buy"] as const;
export const TV_STATUS_CODES = ["0", "1", "2", "3", "4", "5"] as const;
export const TV_TYPE_CODES = ["0", "1", "2", "3", "4", "5", "6"] as const;

function parseIdList(raw: string | null): number[] | undefined {
  if (!raw) return undefined;
  const ids = raw
    .split(/[,|]/)
    .map((n) => parseInt(n, 10))
    .filter((n) => Number.isInteger(n) && n > 0);
  return ids.length > 0 ? ids : undefined;
}

/** A pipe (or comma) list restricted to known codes, returned pipe-joined in the given order. */
function parseCodeList(raw: string | null, allowed: readonly string[]): string | undefined {
  if (!raw) return undefined;
  const codes = raw.split(/[,|]/).filter((c) => allowed.includes(c));
  return codes.length > 0 ? [...new Set(codes)].join("|") : undefined;
}

/**
 * Parse URL search params to discover params
 */
export function parseDiscoverParams(searchParams: URLSearchParams): Partial<DiscoverParams> {
  const params: Partial<DiscoverParams> = {};

  // Support both short and full param names
  const mediaType = searchParams.get("type") || searchParams.get("media_type");
  if (mediaType === "movie" || mediaType === "tv") {
    params.media_type = mediaType;
  }

  const sortBy = searchParams.get("sort") || searchParams.get("sort_by");
  if (sortBy) params.sort_by = sortBy;

  const page = searchParams.get("page");
  if (page) params.page = parseInt(page, 10);

  const withGenres = searchParams.get("genres") || searchParams.get("with_genres");
  if (withGenres) {
    params.with_genres = withGenres
      .split(",")
      .map((n) => parseInt(n, 10))
      .filter(Boolean);
  }

  if (searchParams.get("genre_match") === "any") params.genre_mode = "any";

  const withoutGenres = searchParams.get("exclude_genres") || searchParams.get("without_genres");
  if (withoutGenres) {
    params.without_genres = withoutGenres
      .split(",")
      .map((n) => parseInt(n, 10))
      .filter(Boolean);
  }

  const withKeywords = searchParams.get("keywords") || searchParams.get("with_keywords");
  if (withKeywords) {
    params.with_keywords = withKeywords
      .split(",")
      .map((n) => parseInt(n, 10))
      .filter(Boolean);
  }

  const withCast = searchParams.get("cast") || searchParams.get("with_cast");
  if (withCast) {
    params.with_cast = withCast
      .split(",")
      .map((n) => parseInt(n, 10))
      .filter(Boolean);
  }

  const withCrew = searchParams.get("crew") || searchParams.get("with_crew");
  if (withCrew) {
    params.with_crew = withCrew
      .split(",")
      .map((n) => parseInt(n, 10))
      .filter(Boolean);
  }

  const companies = parseIdList(searchParams.get("companies") || searchParams.get("with_companies"));
  if (companies) params.with_companies = companies;

  const networks = parseIdList(searchParams.get("networks") || searchParams.get("with_networks"));
  if (networks) params.with_networks = networks;

  const status = parseCodeList(searchParams.get("status"), TV_STATUS_CODES);
  if (status) params.with_status = status;

  const tvType = parseCodeList(searchParams.get("tv_type"), TV_TYPE_CODES);
  if (tvType) params.with_type = tvType;

  const language = searchParams.get("language") || searchParams.get("with_original_language");
  if (language) params.with_original_language = language;

  const country = searchParams.get("country") || searchParams.get("with_origin_country");
  if (country) params.with_origin_country = country;

  const voteAvgGte = searchParams.get("min_rating") || searchParams.get("vote_average.gte");
  if (voteAvgGte) params["vote_average.gte"] = parseFloat(voteAvgGte);

  const voteAvgLte = searchParams.get("max_rating");
  if (voteAvgLte && /^\d+(\.\d+)?$/.test(voteAvgLte)) {
    const v = parseFloat(voteAvgLte);
    if (v >= 0 && v < 10) params["vote_average.lte"] = v;
  }

  const voteCountGte = searchParams.get("min_votes") || searchParams.get("vote_count.gte");
  if (voteCountGte) params["vote_count.gte"] = parseInt(voteCountGte, 10);

  const voteCountLte = searchParams.get("max_votes");
  if (voteCountLte && /^\d+$/.test(voteCountLte)) params["vote_count.lte"] = parseInt(voteCountLte, 10);

  // Runtime filter
  const runtime = searchParams.get("runtime");
  if (runtime) {
    const [min, max] = runtime.split("-").map(Number);
    if (!isNaN(min) && min > 0) params["with_runtime.gte"] = min;
    if (!isNaN(max) && max < 999) params["with_runtime.lte"] = max;
  }

  // Watch providers
  const withProviders = searchParams.get("providers") || searchParams.get("with_watch_providers");
  if (withProviders) {
    params.with_watch_providers = withProviders.split(",").map(Number).filter(Boolean);
  }
  const watchRegion = searchParams.get("region") || searchParams.get("watch_region");
  if (watchRegion) params.watch_region = watchRegion;

  const monetization =
    searchParams.get("availability") || searchParams.get("with_watch_monetization_types");
  const availability = parseCodeList(monetization, MONETIZATION_CODES);
  if (availability) params.with_watch_monetization_types = availability;

  // Date range filters
  const releaseFrom =
    searchParams.get("release_from") || searchParams.get("primary_release_date.gte");
  if (releaseFrom) params["primary_release_date.gte"] = releaseFrom;

  const releaseTo = searchParams.get("release_to") || searchParams.get("primary_release_date.lte");
  if (releaseTo) params["primary_release_date.lte"] = releaseTo;

  const airFrom = searchParams.get("air_from") || searchParams.get("first_air_date.gte");
  if (airFrom) params["first_air_date.gte"] = airFrom;

  const airTo = searchParams.get("air_to") || searchParams.get("first_air_date.lte");
  if (airTo) params["first_air_date.lte"] = airTo;

  // Year filters
  const year = searchParams.get("year");
  if (year) params.year = parseInt(year, 10);

  const yearFrom = searchParams.get("year_from");
  if (yearFrom) params.year_gte = parseInt(yearFrom, 10);

  const yearTo = searchParams.get("year_to");
  if (yearTo) params.year_lte = parseInt(yearTo, 10);

  // Certification
  const certification = searchParams.get("cert");
  if (certification && /^[A-Za-z0-9|+\-]{1,40}$/.test(certification)) {
    params.certification = certification;
  }

  // User library filters
  if (searchParams.get("hide_watched") === "1") params.hideWatched = true;
  if (searchParams.get("hide_watchlist") === "1") params.hideWatchlist = true;
  if (searchParams.get("hide_disliked") === "1") params.hideDisliked = true;

  return params;
}

/**
 * The /browse page's params for a URL: parsed filters with the page defaults
 * applied (movie, popularity) and `page` dropped (paging is client-side).
 * Shared by the server page (initial render) and the client (URL → state), so
 * both agree on exactly which request the server-rendered results belong to.
 */
export function browseParamsFromSearch(
  searchParams: URLSearchParams,
): Partial<DiscoverParams> & { media_type: "movie" | "tv" } {
  const { page: _page, ...parsed } = parseDiscoverParams(searchParams);
  return {
    ...parsed,
    media_type: parsed.media_type || "movie",
    sort_by: parsed.sort_by || "popularity.desc",
  };
}

/**
 * Build a browse page URL with the given discover params
 */
export function buildBrowseUrl(params: Partial<DiscoverParams>): string {
  const queryString = serializeDiscoverParams(params);
  return queryString ? `/browse?${queryString}` : "/browse";
}
