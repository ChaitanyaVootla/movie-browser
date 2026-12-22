"use server";

import { headers } from "next/headers";
import { guardedDescription } from "@/server/services/search/guarded-description";
import { checkSearchRateLimit } from "@/lib/search/rate-limit";
import { MAX_SEARCH_QUERY_LENGTH, MOVIE_GENRES, TV_GENRES } from "@/lib/constants";
import { prisma } from "@/server/db/postgres";
import { z } from "zod";
import { searchMulti, searchPerson } from "@/server/services/tmdb";
import { dataLogger } from "@/lib/logger";
import type { MovieListItem, SeriesListItem } from "@/types";

// Validation schemas
const SearchQuerySchema = z.object({
  query: z.string().trim().min(1).max(MAX_SEARCH_QUERY_LENGTH),
  page: z.number().int().positive().default(1),
  semantic: z.boolean().optional(),
});

// Search result types
export interface SearchMovieResult extends MovieListItem {
  media_type: "movie";
}

export interface SearchSeriesResult extends SeriesListItem {
  media_type: "tv";
}

export interface SearchPersonResult {
  id: number;
  name: string;
  profile_path: string | null;
  known_for_department: string;
  popularity: number;
  media_type: "person";
  known_for?: Array<{
    id: number;
    title?: string;
    name?: string;
    media_type: "movie" | "tv";
    poster_path: string | null;
  }>;
}

export type SearchResult = SearchMovieResult | SearchSeriesResult | SearchPersonResult;

export interface SearchResponse {
  results: SearchResult[];
  movies: SearchMovieResult[];
  series: SearchSeriesResult[];
  people: SearchPersonResult[];
  page: number;
  total_pages: number;
  total_results: number;
}

// Quick search response with unified results
export interface QuickSearchResponse {
  /** Unified results in relevance order (movies + series + people interleaved) */
  results: SearchResult[];
}

/**
 * Multi-search across movies, TV shows, and people
 * Used for both autocomplete and full search results
 */
export async function search(input: z.infer<typeof SearchQuerySchema>): Promise<SearchResponse> {
  const { query, page } = SearchQuerySchema.parse(input);

  const response = await searchMulti(query, page);

  // Type-cast and categorize results
  const results = response.results as SearchResult[];
  const movies: SearchMovieResult[] = [];
  const series: SearchSeriesResult[] = [];
  const people: SearchPersonResult[] = [];

  for (const result of results) {
    if (result.media_type === "movie") {
      movies.push(result as SearchMovieResult);
    } else if (result.media_type === "tv") {
      series.push(result as SearchSeriesResult);
    } else if (result.media_type === "person") {
      people.push(result as SearchPersonResult);
    }
  }

  return {
    results,
    movies,
    series,
    people,
    page: response.page,
    total_pages: response.total_pages,
    total_results: response.total_results,
  };
}

/**
 * Search for people only (used for cast/crew filters)
 */
export async function searchPeople(query: string, page = 1) {
  const response = await searchPerson(query, page);

  return {
    results: response.results.map((person) => ({
      ...person,
      media_type: "person" as const,
    })),
    page: response.page,
    total_pages: response.total_pages,
    total_results: response.total_results,
  };
}

/**
 * Quick search for autocomplete (limited results)
 * Returns unified results in TMDB's relevance order
 */
export async function quickSearch(query: string): Promise<QuickSearchResponse> {
  if (typeof query !== "string" || query.length > MAX_SEARCH_QUERY_LENGTH || !query.trim()) {
    return { results: [] };
  }

  const response = await search({ query, page: 1 });

  // Return unified results (keep TMDB's relevance order)
  // Limit to top 8 total results for quick search
  return {
    results: response.results.slice(0, 8),
  };
}

// =============================================================================
// Enhanced Search (Hybrid - pg_trgm + pgvector)
// =============================================================================

import {
  hybridQuickSearchLexical,
  classifyQueryIntent,
  type HybridSearchResult,
  type IntentAnalysis,
} from "@/lib/search";

export interface EnhancedSearchResponse {
  /** Primary results from hybrid search */
  results: HybridSearchResult[];
  /** Detected query intent */
  intent: IntentAnalysis;
  /** Search stats */
  stats: {
    hybridResultCount: number;
    tmdbResultCount: number;
    durationMs: number;
  };
  issue?: "limited" | "unavailable" | "tooShort";
}

// Prefix search returns only enough data to rank. Load the filter fields for
// this small result set instead of filtering on missing genres and ratings.
async function lookup(query: string, page: number) {
  // Keep titles like "1917" and "Blade Runner 2049" intact. A year in
  // parentheses is an explicit disambiguator for remakes.
  const dated = query.match(/^(.+?)\s*\(((?:18|19|20)\d{2})\)$/);
  const titleQuery = dated?.[1] ?? query;
  const matches = await hybridQuickSearchLexical(titleQuery, 36);
  const results = dated ? matches.filter((r) => r.year === dated[2]) : matches;
  const select = {
    id: true,
    genres: { select: { genre: { select: { name: true } } } },
    ratings: { where: { source: { slug: "tmdb" } }, select: { score: true, voteCount: true } },
  };
  const ids = (type: string) => results.filter((r) => r.mediaType === type).map((r) => r.id);
  const [movies, series] = await Promise.all([
    prisma.movie.findMany({ where: { id: { in: ids("movie") } }, select }),
    prisma.series.findMany({ where: { id: { in: ids("series") } }, select }),
  ]);
  for (const item of results) {
    if (item.mediaType === "person") continue;
    const row = (item.mediaType === "movie" ? movies : series).find((r) => r.id === item.id);
    if (!row) continue;
    item.genres = row.genres.map((g) => g.genre.name);
    item.voteAverage = row.ratings[0]?.score;
    item.voteCount = row.ratings[0]?.voteCount;
  }

  // Include missing catalog entries in the grid. The old separate fallback
  // payload was never rendered. Never supplement a description with title hits.
  const local = results.length;
  if (local < 5 && query.length >= 3) {
    try {
      const { results: extra } = await search({ query: titleQuery, page });
      for (const r of extra) {
        const mediaType = r.media_type === "tv" ? "series" : r.media_type;
        if (
          ("adult" in r && r.adult) ||
          results.some((hit) => hit.mediaType === mediaType && hit.id === r.id)
        )
          continue;
        const title = r.media_type === "movie" ? r.title : r.name;
        const year =
          r.media_type === "person"
            ? null
            : (r.media_type === "movie" ? r.release_date : r.first_air_date)?.slice(0, 4) || null;
        if (!title || (dated && dated[2] !== year)) continue;
        results.push({
          id: r.id,
          title,
          mediaType,
          score: 0,
          matchSource: "fuzzy",
          posterPath: r.media_type === "person" ? r.profile_path : r.poster_path,
          year,
          ...(r.media_type === "person"
            ? {}
            : {
                voteAverage: r.vote_average,
                voteCount: r.vote_count,
                genres: r.genre_ids
                  ?.map((id) => (r.media_type === "movie" ? MOVIE_GENRES : TV_GENRES)[id])
                  .filter(Boolean),
              }),
        });
        if (results.length >= local + 10) break;
      }
    } catch {
      dataLogger.warn({ event: "search_tmdb_fallback_failed" });
    }
  }
  return { results, local };
}

export async function enhancedSearch(
  input: z.infer<typeof SearchQuerySchema>
): Promise<EnhancedSearchResponse> {
  const start = Date.now();
  const { query, page, semantic = false } = SearchQuerySchema.parse(input);
  const requestHeaders = await headers();
  const response = (
    results: HybridSearchResult[],
    local: number,
    issue?: EnhancedSearchResponse["issue"]
  ) => ({
    results,
    issue,
    intent: classifyQueryIntent(query),
    stats: {
      hybridResultCount: local,
      tmdbResultCount: results.length - local,
      durationMs: Date.now() - start,
    },
  });
  if (checkSearchRateLimit(requestHeaders)) return response([], 0, "limited");
  if (!semantic) {
    const { results, local } = await lookup(query, page);
    return response(results, local);
  }
  if (query.length < 4) return response([], 0, "tooShort");
  try {
    const results = await guardedDescription(query, requestHeaders);
    return results ? response(results, results.length) : response([], 0, "limited");
  } catch {
    dataLogger.warn({ event: "description_search_unavailable" });
    return response([], 0, "unavailable");
  }
}

/**
 * Quick enhanced search for autocomplete.
 * Faster than full enhancedSearch - optimized for keystroke-by-keystroke.
 */
export async function enhancedQuickSearch(query: string): Promise<{
  results: HybridSearchResult[];
  intent: IntentAnalysis;
}> {
  if (!query.trim() || query.length > MAX_SEARCH_QUERY_LENGTH || checkSearchRateLimit(await headers())) {
    return {
      results: [],
      intent: classifyQueryIntent(""),
    };
  }

  const results = await hybridQuickSearchLexical(query, 8);
  const intent = classifyQueryIntent(query);

  return { results, intent };
}

// Note: HybridSearchResult and IntentAnalysis types should be imported directly
// from "@/lib/search" - type re-exports from server action files cause bundler issues
