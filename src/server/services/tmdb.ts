/**
 * TMDB API Service
 *
 * Handles all TMDB API calls with in-memory caching.
 * Uses node-cache for fast repeated access without hitting the API.
 */

import { cachedFetch, type CacheNamespace } from "@/lib/cache";
import { CACHE_DURATIONS } from "@/lib/constants";
import { tmdbLogger } from "@/lib/logger";

const TMDB_API_KEY = process.env.TMDB_API_KEY;
const TMDB_BASE_URL = "https://api.themoviedb.org/3";

if (!TMDB_API_KEY) {
  tmdbLogger.warn("TMDB_API_KEY not set. TMDB API calls will fail.");
}

interface TMDBFetchOptions {
  params?: Record<string, string>;
  cacheNamespace?: CacheNamespace;
  cacheTTL?: number;
  retries?: number;
  timeout?: number;
}

/**
 * Sleep helper for retry delays
 */
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Raw fetch from TMDB API (no caching)
 */
async function rawFetchFromTMDB<T>(
  endpoint: string,
  params: Record<string, string> = {},
  retries = 3,
  timeout = 20000
): Promise<T> {
  const url = new URL(`${TMDB_BASE_URL}${endpoint}`);
  url.searchParams.set("api_key", TMDB_API_KEY || "");

  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.set(key, value);
  });

  let lastError: Error | null = null;

  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      const response = await fetch(url.toString(), {
        signal: controller.signal,
        // No `cache` option on purpose: Next's default already skips the fetch
        // cache (we use our own cache-service), but an EXPLICIT "no-store" also
        // opts the calling route out of ISR/static rendering — which silently
        // killed page caching site-wide. Default = same freshness, ISR works.
        // Prevent connection pooling issues that cause ECONNRESET
        headers: {
          Connection: "close",
        },
      });

      if (!response.ok) {
        clearTimeout(timeoutId);
        throw new Error(`TMDB API error: ${response.status} ${response.statusText}`);
      }

      // Read the body INSIDE the try and under the same timer. Headers arriving
      // is not the end of the request: with the timer cleared at that point, a
      // body that stalled had no time limit (it hung until the 90s render
      // deadline), and a body that failed to parse rejected outside this try,
      // so it was never retried.
      try {
        return (await response.json()) as T;
      } finally {
        clearTimeout(timeoutId);
      }
    } catch (error) {
      lastError = error as Error;

      // 404 is a definitive answer, not a transient failure: retrying wastes
      // calls AND can mask the 404 behind a later transient error, which
      // breaks media-exists.ts's "TMDB 404 = definitively missing" check.
      if ((error as Error).message?.includes("TMDB API error: 404")) {
        throw error;
      }

      const isConnectionError =
        (error as NodeJS.ErrnoException).code === "ECONNRESET" ||
        (error as Error).message?.includes("fetch failed");

      // Only log non-connection errors or last attempt
      if (!isConnectionError || attempt === retries - 1) {
        tmdbLogger.warn({
          event: "fetch_retry",
          endpoint,
          attempt: attempt + 1,
          maxRetries: retries,
          error: (error as Error).message,
        });
      }

      // Don't wait after the last attempt
      if (attempt < retries - 1) {
        // Exponential backoff: 300ms, 600ms, 1200ms...
        await sleep(300 * Math.pow(2, attempt));
      }
    }
  }

  throw lastError || new Error(`Failed to fetch from TMDB after ${retries} attempts`);
}

/**
 * Build cache key from endpoint and params
 */
function buildCacheKey(endpoint: string, params?: Record<string, string>): string {
  if (!params || Object.keys(params).length === 0) {
    return endpoint;
  }

  const sortedParams = Object.entries(params)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");

  return `${endpoint}?${sortedParams}`;
}

/**
 * Fetch data from TMDB API with in-memory caching
 */
export async function fetchFromTMDB<T>(
  endpoint: string,
  options: TMDBFetchOptions = {}
): Promise<T> {
  const { params = {}, cacheNamespace = "movie", cacheTTL, retries = 3, timeout = 15000 } = options;

  const cacheKey = buildCacheKey(endpoint, params);

  return cachedFetch<T>(
    cacheNamespace,
    cacheKey,
    () => rawFetchFromTMDB<T>(endpoint, params, retries, timeout),
    cacheTTL
  );
}

// ============================================
// Trending Endpoints
// ============================================

interface TMDBListResponse {
  page: number;
  results: unknown[];
  total_pages: number;
  total_results: number;
}

export async function getTrendingMovies(
  timeWindow: "day" | "week" = "week"
): Promise<TMDBListResponse> {
  return fetchFromTMDB<TMDBListResponse>(`/trending/movie/${timeWindow}`, {
    cacheNamespace: "trending",
    cacheTTL: CACHE_DURATIONS.trending,
  });
}

export async function getTrendingTV(
  timeWindow: "day" | "week" = "week"
): Promise<TMDBListResponse> {
  return fetchFromTMDB<TMDBListResponse>(`/trending/tv/${timeWindow}`, {
    cacheNamespace: "trending",
    cacheTTL: CACHE_DURATIONS.trending,
  });
}

export async function getTrendingAll(
  timeWindow: "day" | "week" = "week"
): Promise<TMDBListResponse> {
  return fetchFromTMDB<TMDBListResponse>(`/trending/all/${timeWindow}`, {
    cacheNamespace: "trending",
    cacheTTL: CACHE_DURATIONS.trending,
  });
}

// ============================================
// Movie Endpoints
// ============================================

export async function getMovieDetails(movieId: number): Promise<Record<string, unknown>> {
  return fetchFromTMDB<Record<string, unknown>>(`/movie/${movieId}`, {
    params: {
      append_to_response: "credits,videos,images,keywords,recommendations,similar,watch/providers",
      include_image_language: "en,null",
    },
    cacheNamespace: "movie",
    cacheTTL: CACHE_DURATIONS.movie,
  });
}

export async function getMovieCollection(collectionId: number): Promise<Record<string, unknown>> {
  return fetchFromTMDB<Record<string, unknown>>(`/collection/${collectionId}`, {
    cacheNamespace: "movie",
    cacheTTL: CACHE_DURATIONS.movie,
  });
}

/** A single TMDB artwork entry (the fields the image picker + galleries use). */
export interface TmdbImageItem {
  file_path: string;
  aspect_ratio: number;
  vote_average?: number;
  vote_count?: number;
  width?: number;
  height?: number;
  iso_639_1?: string | null;
}

/**
 * `allLanguages` drops the `en,null` language filter so the picker can offer
 * EVERY localized poster/backdrop, not just English + language-neutral.
 */
export async function getMovieImages(
  movieId: number,
  opts: { allLanguages?: boolean } = {}
): Promise<{
  id: number;
  backdrops: TmdbImageItem[];
  posters: TmdbImageItem[];
  logos: TmdbImageItem[];
}> {
  return fetchFromTMDB(`/movie/${movieId}/images`, {
    params: opts.allLanguages ? {} : { include_image_language: "en,null" },
    cacheNamespace: "images",
    cacheTTL: CACHE_DURATIONS.movie,
  });
}

/**
 * Get watch providers for a movie (lightweight, no credits/images)
 * Returns watch/providers data for all countries
 */
export async function getMovieWatchProviders(movieId: number): Promise<{
  id: number;
  results: Record<
    string,
    {
      link?: string;
      flatrate?: Array<{
        provider_id: number;
        provider_name: string;
        logo_path: string;
        display_priority: number;
      }>;
      rent?: Array<{
        provider_id: number;
        provider_name: string;
        logo_path: string;
        display_priority: number;
      }>;
      buy?: Array<{
        provider_id: number;
        provider_name: string;
        logo_path: string;
        display_priority: number;
      }>;
    }
  >;
}> {
  return fetchFromTMDB(`/movie/${movieId}/watch/providers`, {
    cacheNamespace: "movie",
    cacheTTL: CACHE_DURATIONS.movie,
  });
}

// ============================================
// Series Endpoints
// ============================================

export async function getSeriesDetails(seriesId: number): Promise<Record<string, unknown>> {
  return fetchFromTMDB<Record<string, unknown>>(`/tv/${seriesId}`, {
    params: {
      append_to_response:
        "credits,videos,images,keywords,recommendations,similar,external_ids,watch/providers",
      include_image_language: "en,null",
    },
    cacheNamespace: "series",
    cacheTTL: CACHE_DURATIONS.series,
  });
}

export async function getSeasonDetails(
  seriesId: number,
  seasonNumber: number
): Promise<Record<string, unknown>> {
  return fetchFromTMDB<Record<string, unknown>>(`/tv/${seriesId}/season/${seasonNumber}`, {
    cacheNamespace: "series",
    cacheTTL: CACHE_DURATIONS.series,
  });
}

export async function getEpisodeDetails(
  seriesId: number,
  seasonNumber: number,
  episodeNumber: number
): Promise<Record<string, unknown>> {
  return fetchFromTMDB<Record<string, unknown>>(
    `/tv/${seriesId}/season/${seasonNumber}/episode/${episodeNumber}`,
    {
      params: {
        append_to_response: "credits,images,videos,external_ids",
      },
      cacheNamespace: "series",
      cacheTTL: CACHE_DURATIONS.series,
    }
  );
}

export async function getSeriesImages(
  seriesId: number,
  opts: { allLanguages?: boolean } = {}
): Promise<{
  id: number;
  backdrops: TmdbImageItem[];
  posters: TmdbImageItem[];
  logos: TmdbImageItem[];
}> {
  return fetchFromTMDB(`/tv/${seriesId}/images`, {
    params: opts.allLanguages ? {} : { include_image_language: "en,null" },
    cacheNamespace: "images",
    cacheTTL: CACHE_DURATIONS.series,
  });
}

/** All profile photos for a person (TMDB `/person/{id}/images`). */
export async function getPersonImages(
  personId: number
): Promise<{ id: number; profiles: TmdbImageItem[] }> {
  return fetchFromTMDB(`/person/${personId}/images`, {
    cacheNamespace: "person",
    cacheTTL: CACHE_DURATIONS.person,
  });
}

/** All stills for a single episode (TMDB `/tv/{id}/season/{s}/episode/{e}/images`). */
export async function getEpisodeImages(
  seriesId: number,
  seasonNumber: number,
  episodeNumber: number
): Promise<{ id: number; stills: TmdbImageItem[] }> {
  return fetchFromTMDB(
    `/tv/${seriesId}/season/${seasonNumber}/episode/${episodeNumber}/images`,
    {
      cacheNamespace: "series",
      cacheTTL: CACHE_DURATIONS.series,
    }
  );
}

/**
 * Get watch providers for a series (lightweight, no credits/images)
 * Returns watch/providers data for all countries
 */
export async function getSeriesWatchProviders(seriesId: number): Promise<{
  id: number;
  results: Record<
    string,
    {
      link?: string;
      flatrate?: Array<{
        provider_id: number;
        provider_name: string;
        logo_path: string;
        display_priority: number;
      }>;
      rent?: Array<{
        provider_id: number;
        provider_name: string;
        logo_path: string;
        display_priority: number;
      }>;
      buy?: Array<{
        provider_id: number;
        provider_name: string;
        logo_path: string;
        display_priority: number;
      }>;
    }
  >;
}> {
  return fetchFromTMDB(`/tv/${seriesId}/watch/providers`, {
    cacheNamespace: "series",
    cacheTTL: CACHE_DURATIONS.series,
  });
}

// ============================================
// Person Endpoints
// ============================================

/**
 * Get full person details with all credits, images, and external IDs
 * Use for person detail pages where full data is needed
 */
export async function getPersonDetails(personId: number): Promise<Record<string, unknown>> {
  return fetchFromTMDB<Record<string, unknown>>(`/person/${personId}`, {
    params: {
      append_to_response:
        "movie_credits,tv_credits,combined_credits,images,external_ids,tagged_images",
    },
    cacheNamespace: "person",
    cacheTTL: CACHE_DURATIONS.person,
  });
}

/**
 * Get minimal person info (id, name, profile_path only)
 * Use for filter pills, autocomplete, etc. where full data is not needed
 * Much faster than getPersonDetails as it doesn't fetch credits/images
 */
export async function getPersonBasicInfo(
  personId: number
): Promise<{ id: number; name: string; profile_path: string | null } | null> {
  try {
    const data = await fetchFromTMDB<Record<string, unknown>>(`/person/${personId}`, {
      // No append_to_response = minimal data (~1KB vs ~100KB+)
      cacheNamespace: "person",
      cacheTTL: CACHE_DURATIONS.person,
    });
    if (!data || !data.id) return null;
    return {
      id: data.id as number,
      name: data.name as string,
      profile_path: data.profile_path as string | null,
    };
  } catch {
    return null;
  }
}

// ============================================
// Search Endpoints
// ============================================

export async function searchMulti(query: string, page = 1): Promise<TMDBListResponse> {
  return fetchFromTMDB<TMDBListResponse>("/search/multi", {
    params: {
      query,
      page: String(page),
      include_adult: "false",
    },
    cacheNamespace: "search",
    cacheTTL: CACHE_DURATIONS.search,
  });
}

export interface PersonSearchResult {
  id: number;
  name: string;
  profile_path: string | null;
  known_for_department: string;
  popularity: number;
}

export async function searchPerson(
  query: string,
  page = 1
): Promise<{
  page: number;
  results: PersonSearchResult[];
  total_pages: number;
  total_results: number;
}> {
  return fetchFromTMDB("/search/person", {
    params: {
      query,
      page: String(page),
      include_adult: "false",
    },
    cacheNamespace: "search",
    cacheTTL: CACHE_DURATIONS.search,
  });
}

export interface KeywordSearchResult {
  id: number;
  name: string;
}

export async function searchKeyword(
  query: string,
  page = 1
): Promise<{
  page: number;
  results: KeywordSearchResult[];
  total_pages: number;
  total_results: number;
}> {
  return fetchFromTMDB("/search/keyword", {
    params: {
      query,
      page: String(page),
    },
    cacheNamespace: "search",
    cacheTTL: CACHE_DURATIONS.search,
  });
}

export interface CompanySearchResult {
  id: number;
  name: string;
  logo_path: string | null;
  origin_country?: string;
}

export async function searchCompany(query: string): Promise<{ results: CompanySearchResult[] }> {
  return fetchFromTMDB("/search/company", {
    params: { query, page: "1" },
    cacheNamespace: "search",
    cacheTTL: CACHE_DURATIONS.search,
  });
}

/** A keyword, company or network by id (names for /browse pills, logos for its pickers). */
export async function getCatalogEntity(
  kind: "keyword" | "company" | "network",
  id: number
): Promise<{ id: number; name: string; logo_path?: string | null }> {
  return fetchFromTMDB(`/${kind}/${id}`, {
    cacheNamespace: "discover",
    cacheTTL: 7 * 86400,
  });
}

export interface WatchProviderEntry {
  provider_id: number;
  provider_name: string;
  logo_path: string | null;
  display_priorities?: Record<string, number>;
}

/** Every streaming service TMDB knows in one region, for one media type. */
export async function getWatchProviderCatalog(
  mediaType: "movie" | "tv",
  region: string
): Promise<{ results: WatchProviderEntry[] }> {
  return fetchFromTMDB(`/watch/providers/${mediaType}`, {
    params: { watch_region: region },
    cacheNamespace: "discover",
    cacheTTL: CACHE_DURATIONS.watchProviders,
  });
}

// ============================================
// Discover Endpoints
// ============================================

export async function discoverMovies(
  params: Record<string, string> = {}
): Promise<TMDBListResponse> {
  return fetchFromTMDB<TMDBListResponse>("/discover/movie", {
    params: {
      sort_by: "popularity.desc",
      include_adult: "false",
      ...params,
    },
    cacheNamespace: "discover",
    // Uses CACHE_DURATIONS.discover (30 min) via namespace default
  });
}

export async function discoverTV(params: Record<string, string> = {}): Promise<TMDBListResponse> {
  return fetchFromTMDB<TMDBListResponse>("/discover/tv", {
    params: {
      sort_by: "popularity.desc",
      include_adult: "false",
      ...params,
    },
    cacheNamespace: "discover",
    // Uses CACHE_DURATIONS.discover (30 min) via namespace default
  });
}

// ============================================
// List Endpoints (Now Playing, Upcoming, etc.)
// ============================================

/**
 * Get movies currently in theaters
 */
export async function getNowPlayingMovies(
  page = 1,
  region?: string
): Promise<TMDBListResponse & { dates?: { maximum: string; minimum: string } }> {
  return fetchFromTMDB("/movie/now_playing", {
    params: {
      page: String(page),
      ...(region && { region }),
    },
    cacheNamespace: "trending",
    cacheTTL: CACHE_DURATIONS.trending,
  });
}

/**
 * Get upcoming movies (not yet released)
 */
export async function getUpcomingMovies(
  page = 1,
  region?: string
): Promise<TMDBListResponse & { dates?: { maximum: string; minimum: string } }> {
  return fetchFromTMDB("/movie/upcoming", {
    params: {
      page: String(page),
      ...(region && { region }),
    },
    cacheNamespace: "trending",
    cacheTTL: CACHE_DURATIONS.trending,
  });
}

/**
 * Get top rated movies of all time
 */
export async function getTopRatedMovies(page = 1): Promise<TMDBListResponse> {
  return fetchFromTMDB("/movie/top_rated", {
    params: { page: String(page) },
    cacheNamespace: "trending",
    cacheTTL: CACHE_DURATIONS.trending,
  });
}

/**
 * Get TV shows currently on the air (within 7 days)
 */
export async function getOnTheAirTV(page = 1): Promise<TMDBListResponse> {
  return fetchFromTMDB("/tv/on_the_air", {
    params: { page: String(page) },
    cacheNamespace: "trending",
    cacheTTL: CACHE_DURATIONS.trending,
  });
}

/**
 * Get TV shows airing today
 */
export async function getAiringTodayTV(page = 1): Promise<TMDBListResponse> {
  return fetchFromTMDB("/tv/airing_today", {
    params: { page: String(page) },
    cacheNamespace: "trending",
    cacheTTL: CACHE_DURATIONS.trending,
  });
}

/**
 * Get top rated TV shows of all time
 */
export async function getTopRatedTV(page = 1): Promise<TMDBListResponse> {
  return fetchFromTMDB("/tv/top_rated", {
    params: { page: String(page) },
    cacheNamespace: "trending",
    cacheTTL: CACHE_DURATIONS.trending,
  });
}

/**
 * Get trending people
 */
export async function getTrendingPeople(
  timeWindow: "day" | "week" = "week"
): Promise<TMDBListResponse> {
  return fetchFromTMDB(`/trending/person/${timeWindow}`, {
    cacheNamespace: "trending",
    cacheTTL: CACHE_DURATIONS.trending,
  });
}

/**
 * Get similar movies/series based on TMDB's algorithm
 */
export async function getSimilar(
  id: number,
  mediaType: "movie" | "series",
  page = 1
): Promise<TMDBListResponse> {
  const endpoint = mediaType === "movie" ? `/movie/${id}/similar` : `/tv/${id}/similar`;
  return fetchFromTMDB(endpoint, {
    params: { page: String(page) },
    cacheNamespace: mediaType,
    cacheTTL: CACHE_DURATIONS[mediaType],
  });
}

/**
 * Get recommendations for a movie/series based on TMDB's algorithm
 */
export async function getRecommendations(
  id: number,
  mediaType: "movie" | "series",
  page = 1
): Promise<TMDBListResponse> {
  const endpoint =
    mediaType === "movie" ? `/movie/${id}/recommendations` : `/tv/${id}/recommendations`;
  return fetchFromTMDB(endpoint, {
    params: { page: String(page) },
    cacheNamespace: mediaType,
    cacheTTL: CACHE_DURATIONS[mediaType],
  });
}
