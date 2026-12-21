import { Suspense } from "react";
import type { Metadata } from "next";
import { SearchClient } from "./client";
import { PageMain } from "@/components/features/layout/page-main";

interface SearchPageProps {
  searchParams: Promise<{
    q?: string | string[];
    type?: string;
  }>;
}

export async function generateMetadata({ searchParams }: SearchPageProps): Promise<Metadata> {
  const { q } = await searchParams;
  const query = q?.toString().trim().slice(0, 100) || "";

  if (!query) {
    return {
      title: "Search",
      description: "Search for movies, TV shows, and people.",
    };
  }

  return {
    // Layout template appends "- Movie Browser" — no brand suffix here
    title: `"${query}" - Search Results`,
    description: `Search results for "${query}" - Find movies, TV shows, and people.`,
    robots: { index: false }, // Don't index search pages
  };
}

function SearchSkeleton() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex gap-4 animate-pulse">
          <div className="h-28 w-20 rounded-lg bg-muted" />
          <div className="flex-1 space-y-2 py-2">
            <div className="h-4 w-1/3 rounded bg-muted" />
            <div className="h-3 w-1/4 rounded bg-muted" />
            <div className="h-3 w-full rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const query = params.q?.toString().trim().slice(0, 100) || "";

  return (
    // Full width, like /browse: results are a poster grid that fills the screen
    // (the old max-w-7xl column left ~360px blank each side at 2000px).
    <PageMain>
      <h1 className="sr-only">
        {query ? `Search results for “${query}”` : "Search movies, TV shows, and people"}
      </h1>
      <Suspense fallback={<SearchSkeleton />}>
        <SearchClient initialQuery={query} />
      </Suspense>
    </PageMain>
  );
}
