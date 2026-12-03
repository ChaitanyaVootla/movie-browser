"use client";

/**
 * Results + empty/initial/loading states for /search (split from client.tsx).
 *
 * Image-led like /browse: titles are the site's own poster card (`MediaCard`,
 * hover preview, the viewer's marks after hydration) in the browse grid; people
 * are round portraits. It used to be a full-width list of bordered boxes with
 * an 80px thumbnail and the overview beside it (about 145px per result, inside
 * a 1280px column that left 360px empty on each side of a 2000px screen).
 */
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getMediaPath } from "@/lib/utils";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { MediaCard } from "@/components/features/movie/media-card";
import { POSTER_GRID } from "@/components/features/media/poster-grid";
import { PersonTile } from "@/components/features/person/person-tile";
import type { HybridSearchResult } from "@/lib/search/hybrid";
import {
  splitResults,
  titleSubtitle,
  toCardItem,
  type SearchPerson,
  type SearchTitle,
} from "./search-items";

/** The site's one poster grid (/browse, the library). */
const RESULTS_GRID = POSTER_GRID;

/** Above-the-fold posters load eagerly; the rest are lazy (no head preloads). */
const EAGER_POSTERS = 7;

export function SearchResults({ results }: { results: HybridSearchResult[] }) {
  const { titles, people, peopleFirst } = splitResults(results);
  const titleGrid = titles.length > 0 && <TitleGrid titles={titles} eager={!peopleFirst} />;
  const peopleRow = people.length > 0 && <PeopleGrid people={people} />;
  // Section headings only when both kinds are on screen.
  const both = titles.length > 0 && people.length > 0;

  return (
    <div className="space-y-8 md:space-y-10">
      {peopleFirst ? peopleRow : null}
      {titleGrid && (
        <section className="space-y-4">
          {both && <SectionHeading>Movies and series</SectionHeading>}
          {titleGrid}
        </section>
      )}
      {peopleFirst ? null : peopleRow}
    </div>
  );
}

function TitleGrid({ titles, eager }: { titles: SearchTitle[]; eager: boolean }) {
  return (
    <div className={RESULTS_GRID}>
      {titles.map((r, i) => (
        <MediaCard
          key={`${r.mediaType}-${r.id}`}
          item={toCardItem(r)}
          subtitle={titleSubtitle(r)}
          showBadges={false}
          priority={eager && i < EAGER_POSTERS}
        />
      ))}
    </div>
  );
}

/** Round portraits (`PersonTile`, the site's one person card), wrapping. */
function PeopleGrid({ people }: { people: SearchPerson[] }) {
  return (
    <section className="space-y-4">
      <SectionHeading>People</SectionHeading>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-x-4 gap-y-6 md:grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] md:gap-x-6">
        {people.map((p) => (
          <PersonTile
            key={p.id}
            name={p.title}
            href={getMediaPath("person", p.id, p.title)}
            profilePath={p.posterPath}
            className="mx-auto w-full max-w-[128px]"
          />
        ))}
      </div>
    </section>
  );
}

export function ResultsSkeleton() {
  return (
    <div className={RESULTS_GRID}>
      {Array.from({ length: 14 }).map((_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="aspect-[2/3] rounded-lg" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      ))}
    </div>
  );
}

export interface EmptyStateProps {
  query: string;
  suggestions?: string[];
  onSuggestionClick: (suggestion: string) => void;
}

export function EmptyState({ query, suggestions, onSuggestionClick }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <Search className="h-16 w-16 text-muted-foreground/30" />
      <h2 className="mt-4 text-lg font-semibold">No results found</h2>
      <p className="mt-1 text-muted-foreground">
        We couldn&apos;t find anything for &ldquo;{query}&rdquo;
      </p>

      {/* Did You Mean? Suggestions */}
      {suggestions && suggestions.length > 0 && (
        <div className="mt-6">
          <p className="text-sm text-muted-foreground mb-3">Did you mean:</p>
          <div className="flex flex-wrap gap-2 justify-center">
            {suggestions.map((suggestion) => (
              <Button
                key={suggestion}
                variant="outline"
                size="sm"
                onClick={() => onSuggestionClick(suggestion)}
                className="gap-2"
              >
                <Search className="h-3 w-3" />
                {suggestion}
              </Button>
            ))}
          </div>
        </div>
      )}

      {!suggestions?.length && (
        <p className="mt-4 text-sm text-muted-foreground">
          Try different keywords or check for typos
        </p>
      )}
    </div>
  );
}

export function InitialState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <Search className="h-16 w-16 text-muted-foreground/30" />
      <h2 className="mt-4 text-lg font-semibold">Search for anything</h2>
      <p className="mt-1 text-muted-foreground">Find movies, TV shows, and people</p>
    </div>
  );
}
