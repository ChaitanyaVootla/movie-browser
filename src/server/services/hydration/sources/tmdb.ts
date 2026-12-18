/**
 * TMDB Source for Hydration
 *
 * Fetches comprehensive data from TMDB API with all append_to_response options.
 * This is the PRIMARY source for core content data.
 *
 * ✅ KEEP FOREVER - TMDB is our core data source
 */

import {
  getMovieDetails as getTmdbMovieDetails,
  getSeriesDetails as getTmdbSeriesDetails,
  getSeasonDetails as getTmdbSeasonDetails,
  fetchFromTMDB,
} from "@/server/services/tmdb";
import pLimit from "p-limit";
import type { MediaType } from "../types";
import { hydrationDebug } from "../debug-log";

// =============================================================================
// Types
// =============================================================================

export interface TmdbMovieData {
  id: number;
  title: string;
  original_title: string;
  overview: string;
  adult: boolean;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string | null;
  runtime: number | null;
  popularity: number;
  status: string;
  tagline: string | null;
  budget: number;
  revenue: number;
  homepage: string | null;
  original_language: string;
  origin_country: string[];
  vote_average: number;
  vote_count: number;
  imdb_id: string | null;
  belongs_to_collection: {
    id: number;
    name: string;
    poster_path: string | null;
    backdrop_path: string | null;
  } | null;
  genres: Array<{ id: number; name: string }>;
  production_companies: Array<{
    id: number;
    name: string;
    logo_path: string | null;
    origin_country: string;
  }>;
  production_countries: Array<{ iso_3166_1: string; name: string }>;
  spoken_languages: Array<{ iso_639_1: string; name: string; english_name: string }>;
  credits: {
    cast: Array<{
      id: number;
      name: string;
      character: string;
      profile_path: string | null;
      order: number;
      known_for_department: string;
    }>;
    crew: Array<{
      id: number;
      name: string;
      job: string;
      department: string;
      profile_path: string | null;
    }>;
  };
  videos: {
    results: Array<{
      id: string;
      key: string;
      name: string;
      site: string;
      type: string;
      official: boolean;
      size: number;
      published_at: string;
    }>;
  };
  images: {
    backdrops: Array<{
      file_path: string;
      aspect_ratio: number;
      width: number;
      height: number;
      vote_average: number;
      vote_count: number;
      iso_639_1: string | null;
    }>;
    posters: Array<{
      file_path: string;
      aspect_ratio: number;
      width: number;
      height: number;
      vote_average: number;
      vote_count: number;
      iso_639_1: string | null;
    }>;
    logos: Array<{
      file_path: string;
      aspect_ratio: number;
      width: number;
      height: number;
      vote_average: number;
      vote_count: number;
      iso_639_1: string | null;
    }>;
  };
  keywords: {
    keywords: Array<{ id: number; name: string }>;
  };
  external_ids: {
    imdb_id: string | null;
    wikidata_id: string | null;
    facebook_id: string | null;
    instagram_id: string | null;
    twitter_id: string | null;
  };
  release_dates: {
    results: Array<{
      iso_3166_1: string;
      release_dates: Array<{
        certification: string;
        release_date: string;
        type: number;
        note: string;
      }>;
    }>;
  };
  /**
   * Set ONLY by PG's read transform (`getMovieFromPostgres`), which has no
   * `release_dates`: the distinct release types of the stored certification
   * rows, and the earliest digital / physical / TV date among them. Read by
   * `transformHydratedMovieToMovie`; never written anywhere.
   */
  known_release_types?: number[];
  known_home_release_date?: string;
  "watch/providers": {
    results: Record<
      string,
      {
        link: string;
        flatrate?: Array<{ provider_id: number; provider_name: string; logo_path: string }>;
        rent?: Array<{ provider_id: number; provider_name: string; logo_path: string }>;
        buy?: Array<{ provider_id: number; provider_name: string; logo_path: string }>;
      }
    >;
  };
  recommendations: {
    results: Array<{ id: number; title: string; poster_path: string | null }>;
  };
  reviews: {
    results: Array<{
      id: string;
      author: string;
      author_details: {
        name: string | null;
        username: string;
        avatar_path: string | null;
        rating: number | null;
      };
      content: string;
      created_at: string;
      updated_at: string;
      url: string;
    }>;
  };
}

export interface TmdbSeriesData {
  id: number;
  name: string;
  original_name: string;
  overview: string;
  adult: boolean;
  poster_path: string | null;
  backdrop_path: string | null;
  first_air_date: string | null;
  last_air_date: string | null;
  popularity: number;
  status: string;
  tagline: string | null;
  type: string;
  in_production: boolean;
  number_of_seasons: number;
  number_of_episodes: number;
  episode_run_time: number[];
  homepage: string | null;
  original_language: string;
  origin_country: string[];
  vote_average: number;
  vote_count: number;
  genres: Array<{ id: number; name: string }>;
  networks: Array<{ id: number; name: string; logo_path: string | null; origin_country: string }>;
  production_companies: Array<{
    id: number;
    name: string;
    logo_path: string | null;
    origin_country: string;
  }>;
  spoken_languages?: Array<{
    iso_639_1: string;
    name: string;
    english_name?: string;
  }>;
  seasons: Array<{
    id: number;
    season_number: number;
    name: string;
    overview: string | null;
    poster_path: string | null;
    air_date: string | null;
    episode_count: number;
  }>;
  created_by: Array<{ id: number; name: string; profile_path: string | null }>;
  next_episode_to_air: {
    id: number;
    season_number: number;
    episode_number: number;
    air_date: string;
    name: string;
    overview?: string;
    still_path?: string | null;
    vote_average?: number;
    vote_count?: number;
    runtime?: number;
    episode_type?: string;
    production_code?: string;
    show_id?: number;
  } | null;
  last_episode_to_air: {
    id: number;
    season_number: number;
    episode_number: number;
    air_date: string;
    name: string;
    overview?: string;
    still_path?: string | null;
    vote_average?: number;
    vote_count?: number;
    runtime?: number;
    episode_type?: string;
    production_code?: string;
    show_id?: number;
  } | null;
  credits: TmdbMovieData["credits"];
  // aggregate_credits has ALL cast/crew across all episodes (much more complete than credits)
  aggregate_credits?: {
    cast: Array<{
      id: number;
      name: string;
      profile_path: string | null;
      known_for_department: string;
      roles: Array<{
        character: string;
        episode_count: number;
      }>;
      total_episode_count: number;
      order: number;
    }>;
    crew: Array<{
      id: number;
      name: string;
      profile_path: string | null;
      known_for_department: string;
      department: string;
      jobs: Array<{
        job: string;
        episode_count: number;
      }>;
      total_episode_count: number;
    }>;
  };
  videos: TmdbMovieData["videos"];
  images: TmdbMovieData["images"];
  keywords: {
    results: Array<{ id: number; name: string }>;
  };
  external_ids: {
    imdb_id: string | null;
    tvdb_id: number | null;
    tvrage_id: number | null;
    wikidata_id: string | null;
    facebook_id: string | null;
    instagram_id: string | null;
    twitter_id: string | null;
    freebase_mid: string | null;
    freebase_id: string | null;
  };
  content_ratings: {
    results: Array<{
      iso_3166_1: string;
      rating: string;
    }>;
  };
  "watch/providers": TmdbMovieData["watch/providers"];
  recommendations: {
    results: Array<{ id: number; name: string; poster_path: string | null }>;
  };
  reviews: TmdbMovieData["reviews"];
}

// =============================================================================
// Fetchers
// =============================================================================

/**
 * Fetch complete movie data from TMDB with ALL append_to_response options
 * Uses the central TMDB service with built-in retry logic (3x exponential backoff)
 */
export async function fetchMovieFromTmdb(movieId: number): Promise<TmdbMovieData> {
  return fetchFromTMDB<TmdbMovieData>(`/movie/${movieId}`, {
    params: {
      append_to_response:
        "credits,videos,images,keywords,recommendations,external_ids,watch/providers,release_dates,reviews",
      include_image_language: "en,null",
    },
    cacheNamespace: "movie",
  });
}

/**
 * Fetch complete series data from TMDB with ALL append_to_response options
 * Uses the central TMDB service with built-in retry logic (3x exponential backoff)
 *
 * NOTE: We fetch BOTH credits AND aggregate_credits:
 * - credits: Small subset (main cast only, ~8 people)
 * - aggregate_credits: ALL cast/crew across all episodes (~347 people for Breaking Bad)
 */
export async function fetchSeriesFromTmdb(seriesId: number): Promise<TmdbSeriesData> {
  return fetchFromTMDB<TmdbSeriesData>(`/tv/${seriesId}`, {
    params: {
      append_to_response:
        "credits,aggregate_credits,videos,images,keywords,recommendations,external_ids,watch/providers,content_ratings,reviews",
      include_image_language: "en,null",
    },
    cacheNamespace: "series",
  });
}

/**
 * Generic fetch based on media type
 */
export async function fetchFromTmdb(
  mediaType: MediaType,
  id: number
): Promise<TmdbMovieData | TmdbSeriesData> {
  if (mediaType === "movie") {
    return fetchMovieFromTmdb(id);
  }
  return fetchSeriesFromTmdb(id);
}

// Episode type for season details
export interface TmdbEpisode {
  id: number;
  episode_number: number;
  name: string;
  overview: string | null;
  still_path: string | null;
  air_date: string | null;
  runtime: number | null;
  vote_average: number;
  vote_count: number;
  episode_type?: string;
  production_code?: string;
}

export interface TmdbSeasonWithEpisodes {
  id: number;
  season_number: number;
  name: string;
  overview: string | null;
  poster_path: string | null;
  air_date: string | null;
  episode_count: number;
  /**
   * Absent when this season's episode fetch FAILED. upsertSeasons treats a
   * season without an `episodes` array as "unknown", never as "zero episodes"
   * (an empty array used to make the rewrite DELETE that season's episodes).
   */
  episodes?: TmdbEpisode[];
}

/**
 * Fetch all seasons with episodes for a series (parallel requests)
 * Uses the central TMDB service which has built-in retry logic (3x with exponential backoff)
 */
/**
 * Per-series cap on parallel season fetches. Long-running shows have 40-60
 * seasons, and firing them all at once tripped TMDB's rate limit (1,510 429s in
 * two minutes during the Nov 2026 episode backfill), which also 429s the live
 * site's own TMDB calls on the shared key.
 */
const SEASON_FETCH_CONCURRENCY = 4;

export async function fetchAllSeasonEpisodes(
  seriesId: number,
  seasons: TmdbSeriesData["seasons"]
): Promise<TmdbSeasonWithEpisodes[]> {
  const limit = pLimit(SEASON_FETCH_CONCURRENCY);
  const fetchCount = seasons.filter((s) => s.episode_count > 0).length;

  hydrationDebug(`[Hydration/TMDB] Fetching ${fetchCount} seasons for series ${seriesId}`);

  // Fetch all seasons in parallel using the central TMDB service (has retry logic).
  // A season TMDB lists with 0 episodes (announced, episodes not entered yet) is
  // KEPT with an authoritative empty list and no per-season call. Dropping it
  // (Dec 2026 bug) meant the upsert never wrote its row, so the series page and
  // season picker hid an announced season until TMDB listed its episodes,
  // usually right before it aired.
  const seasonPromises = seasons.map((season) =>
    season.episode_count > 0
      ? limit(async () => {
          try {
            const data = await getTmdbSeasonDetails(seriesId, season.season_number);
            const episodes = (data.episodes as TmdbEpisode[]) || [];

            hydrationDebug(
              `[Hydration/TMDB] Season ${season.season_number}: ${episodes.length} episodes`
            );

            return {
              id: data.id as number,
              season_number: data.season_number as number,
              name: data.name as string,
              overview: data.overview as string | null,
              poster_path: data.poster_path as string | null,
              air_date: data.air_date as string | null,
              episode_count: episodes.length || season.episode_count,
              episodes,
            } as TmdbSeasonWithEpisodes;
          } catch (error) {
            console.warn(`[Hydration/TMDB] Failed to fetch season ${season.season_number}:`, error);
            // No `episodes` key: "unknown", so the upsert keeps the stored episodes.
            return {
              ...season,
              overview: season.overview || null,
            } as TmdbSeasonWithEpisodes;
          }
        })
      : Promise.resolve({
          ...season,
          overview: season.overview || null,
          episodes: [],
        } as TmdbSeasonWithEpisodes)
  );

  const results = await Promise.all(seasonPromises);
  const totalEpisodes = results.reduce((sum, s) => sum + (s.episodes?.length ?? 0), 0);
  hydrationDebug(
    `[Hydration/TMDB] Total: ${totalEpisodes} episodes across ${results.length} seasons`
  );

  return results;
}
