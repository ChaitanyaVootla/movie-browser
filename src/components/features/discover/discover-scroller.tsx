"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Loader2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MediaCard, MediaCardSkeleton } from "@/components/features/movie/media-card";
import { cn } from "@/lib/utils";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { usePreferencesStore, selectCardDisplayMode } from "@/stores/preferences";
import { useScrollDrag } from "@/hooks/use-scroll-drag";
import type { MediaItem } from "@/types";
import type { DiscoverParams } from "@/lib/discover";
import { discover, type DiscoverResult } from "@/server/actions/discover";

interface DiscoverScrollerProps {
  /** Title for the section */
  title: string;
  /** Optional link to see all */
  seeAllHref?: string;
  /** Optional custom label for seeAllHref link */
  seeAllLabel?: string;
  /** Full first page, when available. */
  initialPage?: DiscoverResult;
  /** Filter parameters for fetching more */
  params: Partial<DiscoverParams> & { media_type: "movie" | "tv" };
  /** First-page cards shown before the viewer reaches the sentinel. */
  initialVisibleCount?: number;
  /** Additional class names */
  className?: string;
  /** Content padding class */
  contentPadding?: string;
  /**
   * How many leading cards load eagerly (React 19 turns each into a head
   * preload). Only a scroller at the top of a page should keep the default;
   * a stack of eight scrollers made 64 eager posters on /topics.
   */
  eagerCount?: number;
}

export function DiscoverScroller({
  title,
  seeAllHref,
  seeAllLabel = "View All",
  initialPage,
  params,
  initialVisibleCount = 15,
  className,
  contentPadding = "px-4 md:px-8 lg:px-12",
  eagerCount = 8,
}: DiscoverScrollerProps) {
  const loaderRef = useRef<HTMLDivElement>(null);
  const [results, setResults] = useState<MediaItem[]>(initialPage?.results ?? []);
  const [expanded, setExpanded] = useState(false);
  const [nextPage, setNextPage] = useState<number | null>(
    !initialPage?.results.length ? 1 : initialPage.totalPages > 1 ? 2 : null
  );
  const requestedPage = useRef(0);
  const hasHidden = !expanded && results.length > initialVisibleCount;
  const visibleResults = hasHidden ? results.slice(0, initialVisibleCount) : results;
  const [isPending, startTransition] = useTransition();
  const displayMode = usePreferencesStore(selectCardDisplayMode);

  const {
    scrollRef,
    isDragging,
    dragHandlers,
    scroll,
  } = useScrollDrag();

  // Card sizing based on display mode
  const posterCardClass = "w-[120px] sm:w-[135px] md:w-[150px] lg:w-[160px] flex-shrink-0";
  const wideCardClass = "w-[220px] sm:w-[260px] md:w-[300px] lg:w-[340px] flex-shrink-0";

  // Claim a page synchronously: StrictMode and observer callbacks can repeat
  // before React commits the pending state.
  const loadMore = useCallback(() => {
    if (nextPage === null || requestedPage.current >= nextPage) return;
    requestedPage.current = nextPage;

    startTransition(async () => {
      const result = await discover({ ...params, page: nextPage });
      if (nextPage > 1) setExpanded(true);
      setResults((prev) => [...prev, ...result.results]);
      setNextPage(
        result.results.length > 0 && nextPage < Math.min(result.totalPages, 500) ? nextPage + 1 : null
      );
    });
  }, [params, nextPage]);

  useEffect(() => {
    if (nextPage === 1) loadMore();
  }, [nextPage, loadMore]);

  // Intersection observer for lazy loading at end
  useEffect(() => {
    if (!loaderRef.current || isPending) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting) return;
        if (hasHidden) setExpanded(true);
        else loadMore();
      },
      { root: scrollRef.current, rootMargin: "200px" }
    );

    observer.observe(loaderRef.current);

    return () => observer.disconnect();
  }, [hasHidden, isPending, loadMore, scrollRef]);

  return (
    <section className={cn("space-y-4", className)}>
      {/* Header */}
      <div className={cn("flex items-center justify-between", contentPadding)}>
        <div className="flex items-center gap-3">
          <SectionHeading>{title}</SectionHeading>
          {seeAllHref && (
            <Link
              href={seeAllHref}
              className="inline-flex items-center gap-1 text-sm text-brand hover:text-brand/80"
            >
              {seeAllLabel}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
        <div className="hidden md:flex gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => scroll("left")}
            aria-label="Scroll left"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => scroll("right")}
            aria-label="Scroll right"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Scroll area */}
      <div
        ref={scrollRef}
        className={cn(
          "flex gap-3 pb-4 overflow-x-auto scrollbar-hide touch-pan-x",
          contentPadding,
          isDragging && "cursor-grabbing select-none"
        )}
        {...dragHandlers}
      >
        {results.length === 0 && isPending ? (
          // Initial loading skeletons
          Array.from({ length: displayMode === "wide" ? 6 : 10 }).map((_, i) => (
            <MediaCardSkeleton key={i} className={posterCardClass} wideClassName={wideCardClass} />
          ))
        ) : (
          <>
            {visibleResults.map((item, index) => (
              <MediaCard
                key={`${item.id}-${index}`}
                item={item}
                className={posterCardClass}
                wideClassName={wideCardClass}
                priority={index < eagerCount}
              />
            ))}
            {/* Loader sentinel */}
            {(hasHidden || (nextPage !== null && nextPage > 1)) && (
              <div ref={loaderRef} className="flex items-center justify-center w-16 flex-shrink-0">
                {isPending && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

// Server-rendered version (no interactivity, just displays items)
// Uses the hook for consistent drag behavior
interface DiscoverScrollerServerProps {
  title: string;
  seeAllHref?: string;
  seeAllLabel?: string;
  results: MediaItem[];
  className?: string;
  contentPadding?: string;
}

export function DiscoverScrollerServer({
  title,
  seeAllHref,
  seeAllLabel = "View All",
  results,
  className,
  contentPadding = "px-4 md:px-8 lg:px-12",
}: DiscoverScrollerServerProps) {
  const {
    scrollRef,
    isDragging,
    dragHandlers,
    scroll,
  } = useScrollDrag();

  // Card sizing based on display mode
  const posterCardClass = "w-[120px] sm:w-[135px] md:w-[150px] lg:w-[160px] flex-shrink-0";
  const wideCardClass = "w-[220px] sm:w-[260px] md:w-[300px] lg:w-[340px] flex-shrink-0";

  return (
    <section className={cn("space-y-4", className)}>
      <div className={cn("flex items-center justify-between", contentPadding)}>
        <div className="flex items-center gap-3">
          <SectionHeading>{title}</SectionHeading>
          {seeAllHref && (
            <Link
              href={seeAllHref}
              className="inline-flex items-center gap-1 text-sm text-brand hover:text-brand/80"
            >
              {seeAllLabel}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
        <div className="hidden md:flex gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => scroll("left")}
            aria-label="Scroll left"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => scroll("right")}
            aria-label="Scroll right"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className={cn(
          "flex gap-3 pb-4 overflow-x-auto scrollbar-hide touch-pan-x",
          contentPadding,
          isDragging && "cursor-grabbing select-none"
        )}
        {...dragHandlers}
      >
        {results.map((item, index) => (
          <MediaCard
            key={item.id}
            item={item}
            className={posterCardClass}
            wideClassName={wideCardClass}
            priority={index < 8}
          />
        ))}
      </div>
    </section>
  );
}
