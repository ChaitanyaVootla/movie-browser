"use client";

import Link from "next/link";
import { ChevronLeft, Film, Tv, SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DiscoverGrid, DiscoverScroller } from "@/components/features/discover";
import { PageMain } from "@/components/features/layout/page-main";
import { buildBrowseUrl, type DiscoverParams } from "@/lib/discover";
import type { TopicMeta } from "@/lib/topics";
import type { MediaItem } from "@/types";
import type { DiscoverResult } from "@/server/actions/discover";

interface TopicDetailClientProps {
  topic: TopicMeta;
  initialResults: MediaItem[];
  secondPage?: DiscoverResult;
  totalPages: number;
  totalResults: number;
  variationPreviews: Record<string, DiscoverResult>;
}

export function TopicDetailClient({
  topic,
  initialResults,
  secondPage,
  totalPages,
  totalResults,
  variationPreviews,
}: TopicDetailClientProps) {
  const mediaType = topic.filterParams.media_type as "movie" | "tv";
  const params = topic.filterParams as Partial<DiscoverParams> & {
    media_type: "movie" | "tv";
  };

  return (
    <PageMain className="px-0 md:px-0 lg:px-0">
      {/* Header */}
      <header className="px-4 md:px-8 lg:px-12 py-4 border-b bg-muted/10">
        {/* Breadcrumb */}
        <Link
          href="/topics"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-3"
        >
          <ChevronLeft className="h-4 w-4" />
          All Topics
        </Link>

        {/* Title Row */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-muted">
            {mediaType === "tv" ? (
              <Tv className="h-4 w-4 text-muted-foreground" />
            ) : (
              <Film className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
          <h1 className="text-xl md:text-2xl font-bold">{topic.name}</h1>
          <Badge variant="outline" className="font-normal text-muted-foreground">
            {mediaType === "tv" ? "Shows" : "Movies"}
          </Badge>
          {totalResults > 0 && (
            <span className="text-sm text-muted-foreground">
              {totalResults.toLocaleString()} titles
            </span>
          )}
          <Button asChild variant="outline" size="sm" className="ml-auto gap-1.5">
            <Link href={buildBrowseUrl(params)}>
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Customize
            </Link>
          </Button>
        </div>
      </header>

      {/* Scroll Variations (sub-categories) */}
      {topic.scrollVariations && topic.scrollVariations.length > 0 && (
        <section className="py-8 space-y-8">
          {topic.scrollVariations.slice(0, 6).map((variation, i) => {
            const variationParams = {
              ...params,
              ...variation.filterParams,
            } as Partial<DiscoverParams> & { media_type: "movie" | "tv" };

            return (
              <DiscoverScroller
                key={variation.key}
                title={variation.name}
                initialPage={variationPreviews[variation.key]}
                params={variationParams}
                // Only the first row is above the fold (eager = head preload).
                eagerCount={i === 0 ? 8 : 0}
              />
            );
          })}
        </section>
      )}

      {/* Main Grid */}
      <section className="px-4 md:px-8 lg:px-12 py-8">
        <DiscoverGrid
          title={`All ${topic.name}`}
          initialResults={initialResults}
          secondPage={secondPage}
          totalPages={totalPages}
          totalResults={totalResults}
          params={params}
          infiniteScroll
          // Under the scrollers the grid starts below the fold.
          eagerCount={topic.scrollVariations?.length ? 0 : 7}
        />
      </section>
    </PageMain>
  );
}
