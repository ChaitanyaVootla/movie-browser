"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ContinueWatchingSection,
  useWatchingItems,
} from "@/components/features/home/personalized-sections";
import type { LibrarySection } from "@/lib/library-routes";
import { LibrarySectionNav } from "./library-nav";
import { LibrarySignIn } from "./library-states";
import { WatchlistTab } from "./watchlist-tab";
import { WatchedTab } from "./watched-tab";
import { RatingsTab } from "./ratings-tab";

/**
 * One full Library section (`/library/<section>`): the section chips (the way
 * sideways; "Library" in the title is the way up), then the section's own
 * view, whose filters and sub-tabs live in the query string.
 */
export function LibrarySectionView({ section }: { section: LibrarySection }) {
  const { status } = useSession();
  if (status === "unauthenticated") return <LibrarySignIn />;
  return (
    <div className="space-y-8">
      <LibrarySectionNav active={section} />
      {section === "watching" && <WatchingSection />}
      {section === "watchlist" && <WatchlistTab />}
      {section === "watched" && <WatchedTab />}
      {section === "ratings" && <RatingsTab />}
    </div>
  );
}

/** Everything in progress, as a grid (the overview shows it as one row). */
function WatchingSection() {
  const items = useWatchingItems();
  if (items?.count === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-4">
        <div className="p-4 rounded-full bg-muted">
          <PlayCircle className="h-8 w-8 text-muted-foreground" />
        </div>
        <div className="text-center space-y-2">
          <h2 className="text-lg font-medium">Nothing in progress</h2>
          <p className="text-muted-foreground max-w-sm">
            Start watching something and it&apos;ll show up here so you can pick up right where
            you left off.
          </p>
        </div>
        <Button asChild>
          <Link href="/browse">Browse titles</Link>
        </Button>
      </div>
    );
  }
  return <ContinueWatchingSection layout="grid" />;
}
