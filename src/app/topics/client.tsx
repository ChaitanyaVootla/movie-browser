"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Search, Film, Tv, Sparkles, Layers, ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DiscoverScroller } from "@/components/features/discover";
import { PageMain } from "@/components/features/layout/page-main";
import type { TopicMeta } from "@/lib/topics";
import type { DiscoverResult } from "@/server/actions/discover";
import type { DiscoverParams } from "@/lib/discover";

interface TopicsClientProps {
  genreTopics: TopicMeta[];
  themeTopics: TopicMeta[];
  allTopics: TopicMeta[];
  topicPreviews: Record<string, DiscoverResult>;
}

// Limit quick links to prevent overwhelming UI
const MAX_QUICK_LINKS = 18;

export function TopicsClient({
  genreTopics,
  themeTopics,
  allTopics,
  topicPreviews,
}: TopicsClientProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [expanded, setExpanded] = useState(false);
  const query = searchQuery.trim().toLowerCase();
  const isFiltered = activeTab !== "all" || query !== "";

  // Filter topics based on search and tab
  const filteredTopics = useMemo(() => {
    let topics = allTopics;

    if (activeTab === "genres") {
      topics = genreTopics;
    } else if (activeTab === "themes") {
      topics = themeTopics;
    } else if (activeTab === "movies") {
      topics = allTopics.filter((t) => t.filterParams.media_type === "movie");
    } else if (activeTab === "tv") {
      topics = allTopics.filter((t) => t.filterParams.media_type === "tv");
    }

    if (query) {
      topics = topics.filter((t) => t.name.toLowerCase().includes(query));
    }

    return topics;
  }, [allTopics, genreTopics, themeTopics, activeTab, query]);

  // Topics to display with scrollers (limit for performance)
  const displayTopics = filteredTopics.slice(0, 8);
  const quickLinkTopics = expanded ? filteredTopics : filteredTopics.slice(0, MAX_QUICK_LINKS);

  return (
    <PageMain className="px-0 md:px-0 lg:px-0">
      <div className="px-4 md:px-8 lg:px-12">
        {/* Compact Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-4">
            <h1 className="text-xl md:text-2xl font-bold">Topics</h1>
            <span className="text-sm text-muted-foreground">
              {filteredTopics.length} collections
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Search */}
            <div className="relative w-48 md:w-64">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                aria-label="Search topics"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setExpanded(false);
                }}
                className="pl-8 h-9"
              />
            </div>

            {/* View All Button */}
            <Button asChild variant="outline" size="sm">
              <Link href="/topics/all">
                All Topics
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <Tabs
          value={activeTab}
          onValueChange={(tab) => {
            setActiveTab(tab);
            setExpanded(false);
          }}
          className="mb-4"
        >
          <div className="overflow-x-auto scrollbar-hide -mx-4 px-4 md:mx-0 md:px-0">
            <TabsList className="h-9 w-max">
              <TabsTrigger value="all" className="gap-1.5 text-xs px-3">
                <Layers className="h-3.5 w-3.5" />
                All
              </TabsTrigger>
              <TabsTrigger value="genres" className="gap-1.5 text-xs px-3">
                <Sparkles className="h-3.5 w-3.5" />
                Genres
              </TabsTrigger>
              <TabsTrigger value="themes" className="gap-1.5 text-xs px-3">
                <Sparkles className="h-3.5 w-3.5" />
                Themes
              </TabsTrigger>
              <TabsTrigger value="movies" className="gap-1.5 text-xs px-3">
                <Film className="h-3.5 w-3.5" />
                Movies
              </TabsTrigger>
              <TabsTrigger value="tv" className="gap-1.5 text-xs px-3">
                <Tv className="h-3.5 w-3.5" />
                TV
              </TabsTrigger>
            </TabsList>
          </div>
        </Tabs>

        {/* Quick Links - Limited */}
        <div className="mb-6">
          <div className="flex flex-wrap gap-1.5">
            {quickLinkTopics.map((topic) => (
              <Link key={topic.key} href={`/topics/${topic.key}`} prefetch={false}>
                {/* Semantic tokens: the kind is told by the glyph, not a hue
                    (DESIGN.md: no hardcoded colours). */}
                <Badge
                  variant="outline"
                  className="cursor-pointer transition-colors hover:bg-muted text-xs py-0.5"
                >
                  {topic.filterParams.media_type === "tv" ? (
                    <Tv className="h-3 w-3 mr-1 text-muted-foreground" />
                  ) : (
                    <Film className="h-3 w-3 mr-1 text-muted-foreground" />
                  )}
                  {topic.name}
                </Badge>
              </Link>
            ))}
            {filteredTopics.length > MAX_QUICK_LINKS && (
              <Badge asChild variant="secondary" className="cursor-pointer text-xs py-0.5">
                {isFiltered ? (
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setExpanded(!expanded)}
                  >
                    {expanded ? "Show fewer" : `+${filteredTopics.length - MAX_QUICK_LINKS} more`}
                  </button>
                ) : (
                  <Link href="/topics/all">+{filteredTopics.length - MAX_QUICK_LINKS} more</Link>
                )}
              </Badge>
            )}
          </div>
        </div>
      </div>

      {/* Topic Scrollers */}
      <div className="space-y-8">
        {displayTopics.map((topic, i) => (
          <DiscoverScroller
            key={topic.key}
            // Only the first row is above the fold; eager cards become head preloads.
            eagerCount={i === 0 ? 8 : 0}
            initialVisibleCount={10}
            title={topic.name}
            seeAllHref={`/topics/${topic.key}`}
            initialPage={topicPreviews[topic.key]}
            params={topic.filterParams as Partial<DiscoverParams> & { media_type: "movie" | "tv" }}
          />
        ))}

        {filteredTopics.length === 0 && (
          <div className="text-center py-16 px-4">
            <p className="text-lg font-medium text-muted-foreground">No topics found</p>
            <p className="text-sm text-muted-foreground/70 mt-1">Try a different search term</p>
          </div>
        )}

        {!isFiltered && filteredTopics.length > displayTopics.length && (
          <div className="text-center pb-4">
            <Button asChild variant="outline">
              <Link href="/topics/all">
                View all {filteredTopics.length} topics
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        )}
      </div>
    </PageMain>
  );
}
