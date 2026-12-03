"use client";

import { Sparkles, Film } from "lucide-react";
import { cn } from "@/lib/utils";
import { MediaCard } from "@/components/features/movie/media-card";
import { usePreferencesStore, selectCardDisplayMode } from "@/stores/preferences";
import { MediaScroller } from "./media-scroller";
import { useViewerHistory } from "./viewer-state";
import { filterRecommendations } from "./similar-filter";
import type { MovieListItem, SeriesListItem } from "@/types";
import type { LightMovieListItem, LightSeriesListItem } from "@/types/client-props";

interface SimilarSectionClientProps {
  /** AI embedding-based similar items (server-trimmed to card fields) */
  embeddingSimilar: (LightMovieListItem | LightSeriesListItem)[];
  /** TMDB recommendations (server-trimmed to card fields) */
  recommendations: (LightMovieListItem | LightSeriesListItem)[];
  /** TMDB similar (server-trimmed to card fields) */
  similar: (LightMovieListItem | LightSeriesListItem)[];
  /** Type of media */
  mediaType: "movie" | "series";
  /** Whether embedding results were found (>= 5 items) */
  hasEmbeddingResults: boolean;
  /** Additional class names */
  className?: string;
  /** Maximum items per section (default: 15) */
  maxItems?: number;
}

/**
 * Client component for rendering similar content sections.
 * Handles display mode preferences and filtering.
 */
export function SimilarSectionClient({
  embeddingSimilar,
  recommendations,
  similar,
  mediaType,
  hasEmbeddingResults,
  className,
  maxItems = 15,
}: SimilarSectionClientProps) {
  const displayMode = usePreferencesStore(selectCardDisplayMode);
  // The viewer's watched / disliked titles, after hydration only (null before,
  // and always for guests): these rows are our recommendation (similar-filter.ts).
  const history = useViewerHistory();
  const kind = mediaType === "movie" ? "movie" : "series";

  // Card sizing based on display mode
  const posterCardClass = "w-[140px] sm:w-[160px] md:w-[180px] flex-shrink-0";
  const wideCardClass = "w-[240px] sm:w-[280px] md:w-[320px] flex-shrink-0";

  // Filter out items without poster (for poster mode) or without backdrop (for
  // wide mode), poorly rated titles, and what the viewer has watched or disliked.
  const shown = (items: (LightMovieListItem | LightSeriesListItem)[] | undefined) =>
    filterRecommendations(
      (items ?? []).filter((item) =>
        displayMode === "wide" ? item.backdrop_path : item.poster_path
      ),
      kind,
      history
    ).slice(0, maxItems);

  const filteredEmbedding = shown(embeddingSimilar);
  const filteredRecommendations = shown(recommendations);
  const filteredSimilar = shown(similar);

  const hasEmbedding = filteredEmbedding && filteredEmbedding.length > 0;
  const hasRecommendations = filteredRecommendations && filteredRecommendations.length > 0;
  const hasSimilar = filteredSimilar && filteredSimilar.length > 0;

  // Determine if we should show AI badge: only if we have filtered embedding results
  // This prevents showing AI badge when filtering removed all embedding results
  const shouldShowAI = hasEmbedding && hasEmbeddingResults;

  // Determine if we should show TMDB fallbacks: only if NO embedding results after filtering
  // This ensures TMDB shows when embedding results got filtered out
  const shouldShowTmdbFallback = !hasEmbedding;

  if (!hasEmbedding && !hasRecommendations && !hasSimilar) return null;

  return (
    <div className={cn("space-y-10", className)}>
      {/* AI-Powered Similar (from embeddings) - shown when we have good embedding results */}
      {shouldShowAI && (
        <MediaScroller
          // A plain heading: the uppercase "AI" chip that sat beside it was
          // decoration (DESIGN.md -> Title, person and search pages).
          title="Similar"
          titleIcon={<Film className="h-5 w-5 text-brand" />}
        >
          {filteredEmbedding.map((item) => (
            <MediaCard
              key={item.id}
              item={
                {
                  ...item,
                  media_type: mediaType === "movie" ? "movie" : "tv",
                } as MovieListItem | SeriesListItem
              }
              className={posterCardClass}
              wideClassName={wideCardClass}
            />
          ))}
        </MediaScroller>
      )}

      {/* TMDB Recommendations (show when no embedding results after filtering) */}
      {hasRecommendations && shouldShowTmdbFallback && (
        <MediaScroller title="Recommended" titleIcon={<Sparkles className="h-5 w-5 text-brand" />}>
          {filteredRecommendations.map((item) => (
            <MediaCard
              key={item.id}
              item={
                {
                  ...item,
                  media_type: mediaType === "movie" ? "movie" : "tv",
                } as MovieListItem | SeriesListItem
              }
              className={posterCardClass}
              wideClassName={wideCardClass}
            />
          ))}
        </MediaScroller>
      )}

      {/* TMDB Similar (show when no embedding results after filtering) */}
      {hasSimilar && shouldShowTmdbFallback && (
        <MediaScroller title="More Like This" titleIcon={<Film className="h-5 w-5 text-brand" />}>
          {filteredSimilar.map((item) => (
            <MediaCard
              key={item.id}
              item={
                {
                  ...item,
                  media_type: mediaType === "movie" ? "movie" : "tv",
                } as MovieListItem | SeriesListItem
              }
              className={posterCardClass}
              wideClassName={wideCardClass}
            />
          ))}
        </MediaScroller>
      )}
    </div>
  );
}
