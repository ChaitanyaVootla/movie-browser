/**
 * Smart Discover Tool - Unified Discovery with Optional Semantic Search
 *
 * This is the ONE tool to rule them all for content discovery.
 * It replaces: discover, semantic_search, and find_similar.
 *
 * Key features:
 * - All structured filters (genre, cast, keywords, year, streaming)
 * - Optional semantic query for embedding-based ranking
 * - "Similar to" mode using source item's embedding
 * - User content filtering (hide watched, disliked, watchlist)
 * - PostgreSQL-first with TMDB fallback for missing items
 *
 * The magic: Combine "dark atmospheric thrillers" (semantic) with
 * "from 2020s on Netflix with Tom Hardy" (filters) in ONE call.
 *
 * @see docs/ADVANCED_SEARCH_IMPLEMENTATION_PLAN.md
 */

import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { RunnableConfig } from "@langchain/core/runnables";
import {
  smartDiscover,
  resolveGenreIds,
  resolveKeywordIds,
  resolvePersonIds,
  resolveProviderIds,
  type SmartDiscoverFilters,
} from "@/server/db/postgres/smart-discover";
import { MOVIE_GENRES, TV_GENRES } from "@/lib/constants";
import { getUserExclusions } from "@/server/db/user-data";
import { getUserIdFromConfig, getRegionFromConfig } from "../utils";
import { getForMeExclusions, personalizeResults } from "@/server/services/taste/for-me";
import { aiToolLogger } from "@/lib/logger";

// =============================================================================
// Constants
// =============================================================================

const DEFAULT_LIMIT = 8;
const MAX_LIMIT = 20;
/** forMe re-ranks a wider query pool: limit × factor, capped. */
const FOR_ME_POOL_FACTOR = 4;
const FOR_ME_POOL_MAX = 60;

// Quality presets
const QUALITY_PRESETS: Record<string, { minRating: number; minVotes: number }> = {
  decent: { minRating: 6, minVotes: 100 },
  good: { minRating: 7, minVotes: 200 },
  great: { minRating: 7.5, minVotes: 500 },
  masterpiece: { minRating: 8, minVotes: 1000 },
};

function getDateFromRelative(relative: string): string | null {
  const now = new Date();
  const year = now.getFullYear();

  switch (relative.toLowerCase()) {
    case "recent":
      return `${year - 2}-01-01`;
    case "new":
      const sixMonthsAgo = new Date(now);
      sixMonthsAgo.setMonth(now.getMonth() - 6);
      return sixMonthsAgo.toISOString().split("T")[0];
    case "this year":
      return `${year}-01-01`;
    case "last year":
      return `${year - 1}-01-01`;
    case "classic":
      return null; // Special handling for releasedBefore
    default:
      return null;
  }
}

function findGenreIdByName(
  name: string,
  genreMap: Record<number, string>
): { id: number; matchedName: string } | null {
  const lowerName = name.toLowerCase();
  const entry = Object.entries(genreMap).find(
    ([, genreName]) =>
      genreName.toLowerCase() === lowerName ||
      genreName.toLowerCase().includes(lowerName) ||
      lowerName.includes(genreName.toLowerCase())
  );

  if (entry) {
    return { id: parseInt(entry[0], 10), matchedName: entry[1] };
  }
  return null;
}

// =============================================================================
// Schema
// =============================================================================

const smartDiscoverSchema = z.object({
  // Media type
  mediaType: z
    .enum(["movie", "tv"])
    .default("movie")
    .describe("'movie' or 'tv' (series)"),

  // ===== Semantic Search (THE NEW POWER!) =====
  semanticQuery: z
    .string()
    .optional()
    .describe("Mood/vibe in plain words, ranks results by meaning: 'dark atmospheric', 'feel-good friendship'. Don't repeat the filters in it."),

  similarTo: z
    .number()
    .optional()
    .describe("Id of a title for 'more like X' (from search, a tool result or the current page)."),

  // Result control
  limit: z
    .number()
    .min(1)
    .max(MAX_LIMIT)
    .default(DEFAULT_LIMIT)
    .describe(`1-${MAX_LIMIT}, default ${DEFAULT_LIMIT}`),

  // User library flags
  hideWatched: z.boolean().default(false).describe("Signed in: drop titles they've watched"),
  hideDisliked: z.boolean().default(true).describe("Signed in: drop titles they disliked"),
  hideInWatchlist: z.boolean().default(false).describe("Signed in: drop titles on their watchlist"),
  fromWatchlist: z
    .boolean()
    .default(false)
    .describe("Signed in: list THEIR watchlist ('what's on my list'); other filters still apply."),
  forMe: z
    .boolean()
    .default(false)
    .describe("Signed in, with semanticQuery or similarTo: also rank by THEIR taste and drop what they've seen, saved or rated ('a dark thriller I'd like')."),

  // ===== Genre Filters =====
  genres: z
    .array(z.string())
    .optional()
    .describe("Genre names, e.g. 'Horror', 'Sci-Fi'"),
  excludeGenres: z.array(z.string()).optional(),
  genreMode: z.enum(["and", "or"]).default("or").describe("and = all genres, or = any"),

  // ===== Date Filters =====
  year: z.number().optional(),
  decade: z.number().optional().describe("e.g. 1990 for the 90s"),
  releasedAfter: z
    .string()
    .optional()
    .describe("YYYY, YYYY-MM-DD, 'recent' (2 years), 'new' (6 months), 'this year', 'last year'"),
  releasedBefore: z.string().optional().describe("YYYY, YYYY-MM-DD or 'classic' (before 1980)"),

  // ===== Rating Filters =====
  minRating: z.number().min(0).max(10).optional(),
  maxRating: z.number().min(0).max(10).optional(),
  minVotes: z.number().optional(),
  quality: z
    .enum(["any", "decent", "good", "great", "masterpiece"])
    .optional()
    .describe("decent 6+, good 7+, great 7.5+, masterpiece 8+ (with a vote floor)"),

  // ===== Runtime (movies only) =====
  minRuntime: z.number().optional().describe("Minutes"),
  maxRuntime: z.number().optional().describe("Minutes"),

  // ===== Language & Region =====
  language: z.string().optional().describe("Original language code: 'ko', 'hi'"),
  originCountry: z.string().optional().describe("Country code: 'KR', 'IN'"),

  // ===== Streaming =====
  watchProviders: z
    .array(z.string())
    .optional()
    .describe("Service names, e.g. 'Netflix', 'Prime Video'"),
  watchRegion: z.string().optional().describe("Country for watchProviders; defaults to the user's region"),

  // ===== Cast/Crew =====
  castNames: z.array(z.string()).optional().describe("Actor names"),
  crewNames: z.array(z.string()).optional().describe("Director/writer names"),
  castMode: z.enum(["and", "or"]).default("or"),
  withoutCastNames: z.array(z.string()).optional(),
  withoutCrewNames: z.array(z.string()).optional(),

  // ===== Keywords =====
  keywordNames: z
    .array(z.string())
    .optional()
    .describe("Plot keywords: 'time travel', 'heist', 'based on true story'"),
  withoutKeywordNames: z.array(z.string()).optional(),
  keywordMode: z.enum(["and", "or"]).default("or"),

  // ===== Sorting =====
  sortBy: z
    .enum(["relevance", "popularity", "rating", "release_date", "vote_count"])
    .optional()
    .describe("Default: relevance with semanticQuery, else popularity"),
});

type SmartDiscoverInput = z.infer<typeof smartDiscoverSchema>;

// =============================================================================
// Tool Implementation
// =============================================================================

const TOOL_DESCRIPTION = `Find movies or series by criteria, mood or similarity — the main discovery tool. Put everything in ONE call.

Use when: genre/year/cast/crew/keyword/service/rating/runtime filters, a mood or vibe (semanticQuery), "more like X" (similarTo), or their watchlist (fromWatchlist).
Don't use when: they name one title or person (search), want what's trending (get_trending) or coming soon (get_upcoming).

Examples:
- "Korean horror from the 2020s" → { genres: ["Horror"], originCountry: "KR", releasedAfter: "2020" }
- "feel-good Tom Hanks movies" → { semanticQuery: "feel-good heartwarming", castNames: ["Tom Hanks"] }
- "more like Inception" → { similarTo: 27205 }
- "crime series on Netflix" → { mediaType: "tv", genres: ["Crime"], watchProviders: ["Netflix"] }

Returns id, title, year, rating, a short overview and genres per title; warnings name filters it couldn't match.`;

export const smartDiscoverTool = tool(
  async (input: SmartDiscoverInput, config?: RunnableConfig) => {
    const startTime = Date.now();

    try {
      const mediaType = input.mediaType === "tv" ? "series" : "movie";
      const genreMap = mediaType === "movie" ? MOVIE_GENRES : TV_GENRES;
      const limit = Math.min(input.limit || DEFAULT_LIMIT, MAX_LIMIT);

      const warnings: string[] = [];
      const resolutions: string[] = [];

      // Build filters for smart discover
      const filters: SmartDiscoverFilters = {
        mediaType,
        limit,
        semanticQuery: input.semanticQuery,
        similarToId: input.similarTo,
        genreMode: input.genreMode,
        keywordMode: input.keywordMode,
        castMode: input.castMode,
        sortBy: input.sortBy,
        minSemanticScore: 0.2,
      };

      // ===== Quality Preset =====
      if (input.quality && input.quality !== "any") {
        const preset = QUALITY_PRESETS[input.quality];
        if (preset) {
          if (input.minRating === undefined) filters.minRating = preset.minRating;
          if (input.minVotes === undefined) filters.minVotes = preset.minVotes;
        }
      }
      if (input.minRating !== undefined) filters.minRating = input.minRating;
      if (input.maxRating !== undefined) filters.maxRating = input.maxRating;
      if (input.minVotes !== undefined) filters.minVotes = input.minVotes;

      // ===== Genre Resolution =====
      if (input.genres?.length) {
        const genreIds: number[] = [];
        for (const name of input.genres) {
          const match = findGenreIdByName(name, genreMap);
          if (match) {
            genreIds.push(match.id);
            resolutions.push(`Genre: "${name}" → ${match.matchedName}`);
          } else {
            // Try PostgreSQL resolution as fallback
            const pgResult = await resolveGenreIds([name], mediaType);
            if (pgResult.found.length) {
              genreIds.push(pgResult.found[0].id);
              resolutions.push(`Genre: "${name}" → ID ${pgResult.found[0].id}`);
            } else {
              warnings.push(`Unknown genre: "${name}"`);
            }
          }
        }
        if (genreIds.length) filters.genreIds = genreIds;
      }

      if (input.excludeGenres?.length) {
        const excludeIds: number[] = [];
        for (const name of input.excludeGenres) {
          const match = findGenreIdByName(name, genreMap);
          if (match) excludeIds.push(match.id);
        }
        if (excludeIds.length) filters.excludeGenreIds = excludeIds;
      }

      // ===== Date Filters =====
      if (input.year) {
        filters.year = input.year;
      } else if (input.decade) {
        const startYear = Math.floor(input.decade / 10) * 10;
        filters.releasedAfter = `${startYear}-01-01`;
        filters.releasedBefore = `${startYear + 9}-12-31`;
      } else {
        if (input.releasedAfter) {
          const relDate = getDateFromRelative(input.releasedAfter);
          if (relDate) {
            filters.releasedAfter = relDate;
          } else if (input.releasedAfter.match(/^\d{4}(-\d{2}(-\d{2})?)?$/)) {
            filters.releasedAfter = input.releasedAfter;
          }
        }
        if (input.releasedBefore) {
          if (input.releasedBefore.toLowerCase() === "classic") {
            filters.releasedBefore = "1979-12-31";
          } else if (input.releasedBefore.match(/^\d{4}(-\d{2}(-\d{2})?)?$/)) {
            filters.releasedBefore = input.releasedBefore;
          }
        }
      }

      // ===== Runtime =====
      if (mediaType === "movie") {
        if (input.minRuntime !== undefined) filters.minRuntime = input.minRuntime;
        if (input.maxRuntime !== undefined) filters.maxRuntime = input.maxRuntime;
      }

      // ===== Language & Country =====
      if (input.language) filters.language = input.language;
      if (input.originCountry) filters.originCountry = input.originCountry;

      // ===== Cast/Crew Resolution =====
      if (input.castNames?.length) {
        const result = await resolvePersonIds(input.castNames);
        if (result.found.length) {
          filters.castIds = result.found.map((f) => f.id);
          result.found.forEach((f) => resolutions.push(`Cast: "${f.name}" → ${f.matchedName}`));
        }
        result.notFound.forEach((n) => warnings.push(`Unknown actor: "${n}"`));
      }

      if (input.crewNames?.length) {
        const result = await resolvePersonIds(input.crewNames);
        if (result.found.length) {
          filters.crewIds = result.found.map((f) => f.id);
          result.found.forEach((f) => resolutions.push(`Crew: "${f.name}" → ${f.matchedName}`));
        }
        result.notFound.forEach((n) => warnings.push(`Unknown crew: "${n}"`));
      }

      if (input.withoutCastNames?.length) {
        const result = await resolvePersonIds(input.withoutCastNames);
        if (result.found.length) {
          filters.excludeCastIds = result.found.map((f) => f.id);
        }
      }

      if (input.withoutCrewNames?.length) {
        const result = await resolvePersonIds(input.withoutCrewNames);
        if (result.found.length) {
          filters.excludeCrewIds = result.found.map((f) => f.id);
        }
      }

      // ===== Keywords Resolution =====
      if (input.keywordNames?.length) {
        const result = await resolveKeywordIds(input.keywordNames);
        if (result.found.length) {
          filters.keywordIds = result.found.map((f) => f.id);
          result.found.forEach((f) => resolutions.push(`Keyword: "${f.name}" → ${f.matchedName}`));
        }
        result.notFound.forEach((n) => warnings.push(`Unknown keyword: "${n}"`));
      }

      if (input.withoutKeywordNames?.length) {
        const result = await resolveKeywordIds(input.withoutKeywordNames);
        if (result.found.length) {
          filters.excludeKeywordIds = result.found.map((f) => f.id);
        }
      }

      // ===== Streaming =====
      if (input.watchProviders?.length) {
        const result = await resolveProviderIds(input.watchProviders);
        if (result.found.length) {
          filters.providerIds = result.found.map((f) => f.id);
          result.found.forEach((f) => resolutions.push(`Provider: "${f.name}" → ${f.matchedName}`));
        }
        result.notFound.forEach((n) => warnings.push(`Unknown provider: "${n}"`));
      }
      // The user's region unless the model names another country.
      filters.watchRegion = input.watchRegion?.trim().toUpperCase() || getRegionFromConfig(config);

      // ===== User Library Filters =====
      const userId = getUserIdFromConfig(config);
      const needsUserData =
        userId &&
        (input.hideWatched || input.hideDisliked || input.hideInWatchlist || input.fromWatchlist);

      if (needsUserData) {
        const exclusions = await getUserExclusions(userId, mediaType);

        if (input.fromWatchlist) {
          // INCLUDE mode: only return watchlist items
          if (exclusions.watchlistIds.length === 0) {
            // Empty watchlist - return early with helpful message
            return JSON.stringify({
              totalResults: 0,
              resultsReturned: 0,
              mediaType,
              message: "Your watchlist is empty! Save some titles first.",
              [mediaType === "movie" ? "movies" : "series"]: [],
            });
          }
          filters.watchlistIds = exclusions.watchlistIds;
          filters.fromWatchlist = true;
        } else {
          // EXCLUDE mode (standard behavior)
          if (input.hideWatched && exclusions.watchedIds.length) {
            filters.watchedIds = exclusions.watchedIds;
          }
          if (input.hideDisliked && exclusions.dislikedIds.length) {
            filters.dislikedIds = exclusions.dislikedIds;
          }
          if (input.hideInWatchlist && exclusions.watchlistIds.length) {
            filters.watchlistIds = exclusions.watchlistIds;
          }
        }
      } else if (input.fromWatchlist && !userId) {
        // User not logged in but requested watchlist
        return JSON.stringify({
          error: "Not logged in",
          message: "Sign in to see your watchlist!",
          [mediaType === "movie" ? "movies" : "series"]: [],
        });
      }

      // ===== Taste-aware ("for me") =====
      // Signed-in + a query/similar-to only: widen the pool, drop everything the
      // user engaged with, re-rank by query × centered taste (services/taste/for-me).
      const forMe = Boolean(input.forMe && userId && !input.fromWatchlist && (input.semanticQuery || input.similarTo));
      if (forMe && userId) {
        const engaged = await getForMeExclusions(userId, mediaType);
        if (engaged.length) filters.excludeIds = [...(filters.excludeIds ?? []), ...engaged];
        filters.limit = Math.min(FOR_ME_POOL_MAX, limit * FOR_ME_POOL_FACTOR);
      }

      // ===== Execute Smart Discover =====
      const discovered = await smartDiscover(filters);
      let totalFound = discovered.totalFound;
      let results = discovered.results;
      let forMeStatus: string | null = null;
      if (forMe && userId) {
        const personalized = await personalizeResults(userId, mediaType, results, limit);
        results = personalized.items;
        forMeStatus = personalized.status;
        // The pool was widened ×FOR_ME_POOL_FACTOR for the re-rank; report what
        // the user actually gets, not the internal pool size.
        totalFound = results.length;
      }

      // ===== Build Response =====
      const response: Record<string, unknown> = {
        totalResults: totalFound,
        resultsReturned: results.length,
        mediaType,
      };

      if (input.semanticQuery) {
        response.semanticQuery = input.semanticQuery;
      }
      if (input.similarTo) {
        response.similarTo = input.similarTo;
      }
      if (forMeStatus) {
        response.forMe = forMeStatus; // "applied" | "no_profile" (query order kept) | "error"
      }
      if (resolutions.length) {
        response.resolved = resolutions;
      }
      if (warnings.length) {
        response.warnings = warnings;
      }

      // Format results for LLM
      const key = mediaType === "movie" ? "movies" : "series";
      response[key] = results.map((item) => ({
        id: item.id,
        title: item.title,
        year: item.year || "Unknown",
        rating: item.rating?.toFixed(1) || "N/A",
        overview: item.overview?.slice(0, 150) || "",
        genres: item.genres.join(", "),
        ...(item.semanticScore !== undefined
          ? { relevance: `${(item.semanticScore * 100).toFixed(0)}%` }
          : {}),
      }));

      const durationMs = Date.now() - startTime;

      aiToolLogger.info({
        event: "tool_call",
        tool: "smart_discover",
        mediaType,
        hasSemanticQuery: !!input.semanticQuery,
        hasSimilarTo: !!input.similarTo,
        forMe: forMeStatus,
        resultCount: results.length,
        durationMs,
      });

      return JSON.stringify(response);
    } catch (error) {
      aiToolLogger.error({
        event: "tool_error",
        tool: "smart_discover",
        error: error instanceof Error ? error.message : String(error),
      });
      return JSON.stringify({
        error: "smart_discover failed",
        hint: "Don't retry the same call. Try fewer filters, or recommend from knowledge with [MOVIE::Title (Year)|hook] tags.",
      });
    }
  },
  {
    name: "smart_discover",
    description: TOOL_DESCRIPTION,
    schema: smartDiscoverSchema,
  }
);
