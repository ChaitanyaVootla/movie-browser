"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { Bookmark, CalendarClock, Eye, Library as LibraryIcon, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MediaScroller } from "@/components/features/media/media-scroller";
import { SectionHeading } from "@/components/features/layout/section-heading";
import {
  ContinueWatchingSection,
  useWatchingItems,
} from "@/components/features/home/personalized-sections";
import { BackdropTile, PosterTile } from "@/components/features/home/rows/cards";
import type { TileTitle } from "@/components/features/home/rows/art";
import { buildBrowseUrl } from "@/lib/discover";
import { getMediaHref, cn } from "@/lib/utils";
import { libraryHref, libraryUrlFromLegacyQuery } from "@/lib/library-routes";
import { sortRatedTitles } from "@/lib/library-ratings";
import {
  OVERVIEW_ROW_LIMIT,
  kindAndYear,
  ratedLine,
  relativeDayLabel,
  watchlistRowEntries,
  whenLine,
} from "@/lib/library-overview";
import { episodeCode } from "@/lib/tracking-format";
import { LibrarySectionNav } from "./library-nav";
import { LibrarySignIn } from "./library-states";
import {
  useRatingsQuery,
  useWatchedQuery,
  useWatchlistQuery,
  watchlistTotal,
  type WatchlistSeries,
} from "./library-queries";

/*
 * `/library` — the overview (DESIGN.md -> Signed-in pages -> Library). One
 * short row per part of the collection, newest first, each with "See all N"
 * into its full section (`/library/<section>`, filters and all). Order follows
 * what you are most likely to do next: keep watching, catch what is airing,
 * pick from what you saved, then look back at what you watched and rated.
 *
 * Every row hides when it is empty (the chips above still reach its section),
 * and the page says so plainly when the whole library is empty. All of it is a
 * client island under a cached shell: no viewer data in the HTML.
 */

/** Poster width in the overview rows: a size up from "Recently viewed" on home. */
const POSTER = "w-[120px] sm:w-[136px] md:w-[152px]";
/** Backdrop width for "Airing next" — smaller than Continue watching, which leads. */
const BACKDROP = "w-[240px] sm:w-[260px] md:w-[300px]";

export function LibraryOverview() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  // The pre-Dec-2026 tabbed page lived at /library?tab=X — bookmarks and
  // shared links land on the section instead of a page that ignores the param.
  const legacyTarget = libraryUrlFromLegacyQuery(searchParams.toString());
  useEffect(() => {
    if (legacyTarget) router.replace(legacyTarget);
  }, [legacyTarget, router]);

  if (legacyTarget) return <OverviewSkeleton />;
  if (status === "unauthenticated") return <LibrarySignIn />;
  return <SignedInOverview />;
}

function SignedInOverview() {
  const watching = useWatchingItems();
  const watchlist = useWatchlistQuery();
  const watched = useWatchedQuery();
  const ratings = useRatingsQuery();

  const counts = {
    watching: watching?.count ?? null,
    watchlist: watchlistTotal(watchlist.data),
    watched: watched.data?.totalCount ?? null,
    ratings: ratings.data?.totalCount ?? null,
  };
  const allEmpty = Object.values(counts).every((n) => n === 0);

  return (
    <div className="space-y-8 md:space-y-10">
      <LibrarySectionNav counts={counts} extras />
      {allEmpty ? (
        <EmptyLibrary />
      ) : (
        <div className="space-y-10 md:space-y-12">
          <ContinueWatchingSection seeAllHref={libraryHref("watching")} />
          <AiringRow query={watchlist} />
          <WatchlistRow query={watchlist} />
          <WatchedRow query={watched} />
          <RatedRow query={ratings} />
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ rows */

/**
 * The shared shell of an overview row: heading with its icon, "See all N"
 * into the section, a skeleton while loading, a one-line retry on error, and
 * nothing at all when empty.
 */
function OverviewRow({
  title,
  icon,
  href,
  total,
  seeAllLabel,
  state,
  shape = "poster",
  children,
}: {
  title: string;
  icon: ReactNode;
  href: string;
  total: number;
  /** Override "See all N" when the section holds more than this row's kind. */
  seeAllLabel?: string;
  state: { isLoading: boolean; error: unknown; refetch: () => unknown; empty: boolean };
  shape?: "poster" | "backdrop";
  children: ReactNode;
}) {
  const heading = <SectionHeading icon={icon}>{title}</SectionHeading>;
  if (state.isLoading) return <RowSkeleton heading={heading} shape={shape} />;
  if (state.error) {
    return (
      <section className="space-y-3">
        {heading}
        <p className="text-sm text-muted-foreground">
          Couldn&apos;t load this.{" "}
          <button
            type="button"
            onClick={() => state.refetch()}
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            Try again
          </button>
        </p>
      </section>
    );
  }
  if (state.empty) return null;
  return (
    <MediaScroller
      title={heading}
      contentPadding=""
      gap={shape === "poster" ? "gap-3 md:gap-4" : "gap-4"}
      seeAllHref={href}
      seeAllLabel={seeAllLabel ?? `See all ${total}`}
    >
      {children}
    </MediaScroller>
  );
}

function RowSkeleton({ heading, shape }: { heading: ReactNode; shape: "poster" | "backdrop" }) {
  return (
    <section className="space-y-4" aria-busy="true">
      {heading}
      <div className="flex gap-3 overflow-hidden md:gap-4" aria-hidden>
        {Array.from({ length: shape === "poster" ? 9 : 5 }).map((_, i) => (
          <div key={i} className={cn("flex-shrink-0 space-y-2", shape === "poster" ? POSTER : BACKDROP)}>
            <Skeleton className={cn("rounded-lg", shape === "poster" ? "aspect-[2/3]" : "aspect-video")} />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        ))}
      </div>
    </section>
  );
}

function tile(
  id: number,
  mediaType: "movie" | "tv",
  title: string,
  posterPath: string | null,
  backdropPath: string | null,
  date?: string,
  rating?: number,
): TileTitle {
  return {
    id,
    mediaType,
    title,
    href: getMediaHref(id, mediaType === "movie", title),
    posterPath,
    backdropPath,
    date: date ?? "",
    rating,
  };
}

type WatchlistQuery = ReturnType<typeof useWatchlistQuery>;

/**
 * Shows on the watchlist with an episode coming, soonest first: the timely
 * row, so wide cards with the episode and its day.
 */
function AiringRow({ query }: { query: WatchlistQuery }) {
  const airing = query.data?.series.currentlyAiring ?? [];
  return (
    <OverviewRow
      title="Airing next"
      icon={<CalendarClock className="h-5 w-5 text-brand" />}
      href={libraryHref("watchlist", { type: "series" })}
      total={query.data?.series.totalCount ?? 0}
      // The link opens every saved show, not just the airing ones.
      seeAllLabel={`All shows ${query.data?.series.totalCount ?? 0}`}
      state={{ ...query, empty: airing.length === 0 }}
      shape="backdrop"
    >
      {airing.slice(0, OVERVIEW_ROW_LIMIT).map((s, i) => (
        <BackdropTile
          key={s.id}
          item={tile(s.id, "tv", s.name, s.poster_path, s.backdrop_path, s.first_air_date, s.vote_average)}
          heading="none"
          caption
          sub={airingLine(s)}
          className={BACKDROP}
          // Every card here is on the watchlist: the chip would say nothing.
          marks="none"
          track={{ section: "library_airing", position: i }}
        />
      ))}
    </OverviewRow>
  );
}

function airingLine(s: WatchlistSeries): string {
  const ep = s.next_episode_to_air;
  if (!ep) return "New episodes coming";
  return `${episodeCode(ep.season_number, ep.episode_number)} · ${relativeDayLabel(ep.air_date)}`;
}

/** Everything else on the watchlist, movies and shows together, newest save first. */
function WatchlistRow({ query }: { query: WatchlistQuery }) {
  const entries = query.data ? watchlistRowEntries(query.data) : [];
  const total = watchlistTotal(query.data) ?? 0;
  // Empty when the only saved titles are airing shows: the row above has them.
  return (
    <OverviewRow
      title="Watchlist"
      icon={<Bookmark className="h-5 w-5 text-brand" />}
      href={libraryHref("watchlist", { type: entries[0]?.mediaType === "movie" ? "movies" : undefined })}
      total={total}
      state={{ ...query, empty: entries.length === 0 }}
    >
      {entries.map((e, i) => (
        <PosterTile
          key={`${e.mediaType}-${e.id}`}
          item={tile(e.id, e.mediaType, e.title, e.posterPath, e.backdropPath, e.date)}
          caption
          sub={kindAndYear(e.mediaType, e.date)}
          className={POSTER}
          marks="none"
          track={{ section: "library_watchlist", position: i }}
        />
      ))}
    </OverviewRow>
  );
}

function WatchedRow({ query }: { query: ReturnType<typeof useWatchedQuery> }) {
  const movies = (query.data?.movies ?? []).slice(0, OVERVIEW_ROW_LIMIT);
  return (
    <OverviewRow
      title="Recently watched"
      icon={<Eye className="h-5 w-5 text-brand" />}
      href={libraryHref("watched")}
      total={query.data?.totalCount ?? 0}
      state={{ ...query, empty: movies.length === 0 }}
    >
      {movies.map((m, i) => (
        <PosterTile
          key={m.id}
          item={tile(m.id, "movie", m.title, m.poster_path, m.backdrop_path, m.release_date, m.vote_average)}
          caption
          sub={whenLine("Watched", m.watchedAt)}
          className={POSTER}
          dim={false}
          track={{ section: "library_watched", position: i }}
        />
      ))}
    </OverviewRow>
  );
}

function RatedRow({ query }: { query: ReturnType<typeof useRatingsQuery> }) {
  const items = sortRatedTitles(query.data?.items ?? [], "rated").slice(0, OVERVIEW_ROW_LIMIT);
  const latest = items[0];
  return (
    <OverviewRow
      title="Recently rated"
      icon={<Star className="h-5 w-5 text-brand" />}
      // Open the section on the kind of title just rated (it defaults to movies).
      href={libraryHref("ratings", { type: latest?.mediaType === "series" ? "series" : undefined })}
      total={query.data?.totalCount ?? 0}
      state={{ ...query, empty: items.length === 0 }}
    >
      {items.map((r, i) => (
        <PosterTile
          key={`${r.mediaType}-${r.id}`}
          item={tile(
            r.id,
            r.mediaType === "movie" ? "movie" : "tv",
            r.title,
            r.poster_path,
            r.backdrop_path,
            r.date,
            r.vote_average,
          )}
          caption
          sub={ratedLine(r)}
          className={POSTER}
          dim={false}
          track={{ section: "library_rated", position: i }}
        />
      ))}
    </OverviewRow>
  );
}

/* --------------------------------------------------------------- states */

function EmptyLibrary() {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-16 text-center space-y-4">
      <div className="rounded-full bg-muted p-4">
        <LibraryIcon className="h-8 w-8 text-muted-foreground" />
      </div>
      <div className="space-y-2">
        <h2 className="text-lg font-semibold">Your library is empty</h2>
        <p className="max-w-md text-muted-foreground">
          Save a title to your watchlist, mark what you have seen, or rate something, and it
          shows up here. Shows you start watching appear at the top, ready to continue.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link href={buildBrowseUrl({ media_type: "movie" })}>Browse movies</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href={buildBrowseUrl({ media_type: "tv" })}>Browse TV shows</Link>
        </Button>
      </div>
    </div>
  );
}

export function OverviewSkeleton() {
  return (
    <div className="space-y-8 md:space-y-10" aria-busy="true">
      <div className="flex gap-2 overflow-hidden">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-32 flex-shrink-0 rounded-full md:h-9" />
        ))}
      </div>
      <div className="space-y-10 md:space-y-12">
        <RowSkeleton heading={<Skeleton className="h-7 w-48" />} shape="backdrop" />
        <RowSkeleton heading={<Skeleton className="h-7 w-40" />} shape="poster" />
      </div>
    </div>
  );
}
