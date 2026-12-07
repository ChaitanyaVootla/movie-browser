"use client";

import { History, PlayCircle } from "lucide-react";
import { useSafeSession } from "@/hooks/use-safe-session";
import { useAnalytics } from "@/hooks/use-analytics";
import { cn, getDisplayTitle, getMediaHrefFromItem, isMovieItem } from "@/lib/utils";
import { useUserStore, selectContinueWatching, selectRecents, selectIsHydrated } from "@/stores/user";
import type { ContinueWatchingItem, RecentItem } from "@/stores/user";
import type { UpNextItemDTO } from "@/types/social";
import { MediaScroller } from "@/components/features/media/media-scroller";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { BackdropTile, PERSONAL_TILE, PosterTile } from "./rows/cards";
import type { TileTitle } from "./rows/art";
import { upNextTile, useUpNext } from "./up-next-section";
import { continueItems } from "./continue-selection";
import { providerLabel } from "@/lib/watch-options";

/*
 * The signed-in viewer's own rows at the top of the home page (DESIGN.md ->
 * Home page -> Your rows). Client islands: the page is ISR- and edge-cached, so
 * they render nothing for guests and nothing in the server HTML, and read the
 * user store / POST actions after hydration. They use the same card primitives
 * as the rest of the page (`rows/cards.tsx`).
 */

/** With this few cards a row fills the width instead of leaving it empty (wide screens). */
const FILL_BELOW = 5;
/** A filling card grows to at most this (16:9 → about 315px tall). */
const FILL_CARD = "lg:min-w-[340px] lg:max-w-[560px] lg:flex-1";

function tileOf(item: RecentItem | ContinueWatchingItem): TileTitle {
  const isMovie = isMovieItem(item);
  return {
    id: item.itemId,
    mediaType: isMovie ? "movie" : "tv",
    title: getDisplayTitle(item),
    href: getMediaHrefFromItem(item.itemId, item),
    posterPath: item.poster_path ?? null,
    backdropPath: item.backdrop_path ?? null,
  };
}

function RowSkeleton({ heading }: { heading: React.ReactNode }) {
  return (
    <section className="space-y-4" aria-busy="true">
      {heading}
      <div className="flex gap-4 overflow-hidden" aria-hidden>
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className={cn("flex-shrink-0 space-y-2", PERSONAL_TILE)}>
            <Skeleton className="aspect-video rounded-xl" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * What "Continue watching" holds for the signed-in viewer: the Up Next
 * episodes, then the rest (`continueItems`). Null while loading or signed out.
 * Shared by the row and the Library's Watching chip, so the count on the chip
 * is the row's count.
 */
export function useWatchingItems(): {
  upNext: UpNextItemDTO[];
  rest: ContinueWatchingItem[];
  count: number;
} | null {
  const { status } = useSafeSession();
  const isHydrated = useUserStore(selectIsHydrated);
  const continueWatching = useUserStore(selectContinueWatching);
  const upNext = useUpNext(status === "authenticated");
  if (status !== "authenticated" || !isHydrated || upNext === null) return null;
  const rest = continueItems(upNext, continueWatching);
  return { upNext, rest, count: upNext.length + rest.length };
}

/** The Watching section's grid: one column on phones, up to four on wide screens. */
const WATCHING_GRID = "grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 min-[112.5rem]:grid-cols-4";

/**
 * "Continue watching": the next episode of every show the viewer is watching
 * (Up Next, `getUpNext`) and then the titles they last opened a service for
 * (the store's continue-watching list), one card per title, including titles
 * already marked watched: a rewatch (`continueItems`). Episodes resume the series page at that
 * episode; the others open the service, as before. No grey and no chip: every
 * card in this row is something to continue.
 *
 * `layout="grid"` is the Library's Watching section (every card, wrapping);
 * `seeAllHref` adds the row's "See all" (only worth it past a screenful).
 */
export function ContinueWatchingSection({
  layout = "row",
  seeAllHref,
}: {
  layout?: "row" | "grid";
  seeAllHref?: string;
} = {}) {
  const { status } = useSafeSession();
  const { trackAction } = useAnalytics();
  const items = useWatchingItems();

  if (status !== "authenticated") return null;
  const heading = (
    <SectionHeading icon={<PlayCircle className="h-5 w-5 text-brand" />}>Continue watching</SectionHeading>
  );
  if (items === null) return layout === "grid" ? <GridSkeleton /> : <RowSkeleton heading={heading} />;

  const { upNext, rest, count } = items;
  if (count === 0) return null;
  const width =
    layout === "grid" ? "w-full" : cn(PERSONAL_TILE, count < FILL_BELOW && FILL_CARD);

  const cards = (
    <>
      {upNext.map((item, i) => {
        const { tile, sources, sub } = upNextTile(item);
        return (
          <BackdropTile
            key={`up-${item.seriesId}`}
            item={tile}
            sources={sources}
            size="lg"
            heading="none"
            caption
            sub={sub}
            className={width}
            // Everything here is actionable: no grey, no chip (the hairline still shows progress).
            marks="none"
            dim={false}
            onClick={() =>
              trackAction({
                action: "up_next_click",
                mediaType: "series",
                itemId: item.seriesId,
                itemTitle: item.seriesName,
                metadata: { seasonNumber: item.seasonNumber, episodeNumber: item.episodeNumber, position: i },
              })
            }
          />
        );
      })}
      {rest.map((item) => {
        const tile = tileOf(item);
        const external = !!item.watchLink;
        // Stored as the option's key ("netflix", or TMDB's id "8"): show the service's name.
        const service = providerLabel(item.watchProviderName);
        return (
          <BackdropTile
            key={`cw-${item.itemId}-${item.isMovie}`}
            item={tile}
            size="lg"
            heading="none"
            caption
            sub={service ? `On ${service}` : "Continue watching"}
            href={external ? item.watchLink : tile.href}
            external={external}
            label={service ? `${tile.title}, watch on ${service}` : tile.title}
            className={width}
            marks="none"
            dim={false}
            onClick={() =>
              trackAction({
                action: "continue_watching_click",
                mediaType: tile.mediaType === "movie" ? "movie" : "series",
                itemId: tile.id,
                itemTitle: tile.title,
                metadata: { provider: item.watchProviderName },
              })
            }
          />
        );
      })}
    </>
  );

  if (layout === "grid") return <div className={WATCHING_GRID}>{cards}</div>;
  return (
    <MediaScroller
      title={heading}
      contentPadding=""
      showControls={count > 4}
      seeAllHref={seeAllHref && count > 4 ? seeAllHref : undefined}
      seeAllLabel="See all"
    >
      {cards}
    </MediaScroller>
  );
}

function GridSkeleton() {
  return (
    <div className={WATCHING_GRID} aria-busy="true">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="aspect-video rounded-xl" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}

/** "Recently viewed": the titles the viewer last opened, as small posters. */
export function RecentVisitsSection() {
  const { status } = useSafeSession();
  const isHydrated = useUserStore(selectIsHydrated);
  const recents = useUserStore(selectRecents);
  if (status !== "authenticated" || !isHydrated || recents.length === 0) return null;
  return (
    <MediaScroller
      title="Recently viewed"
      titleIcon={<History className="h-5 w-5 text-brand" />}
      contentPadding=""
      gap="gap-3 md:gap-4"
    >
      {recents.map((item, i) => (
        <PosterTile
          key={`${item.itemId}-${item.isMovie}`}
          item={tileOf(item)}
          caption
          className="w-[112px] md:w-[132px]"
          track={{ section: "recently_viewed", position: i }}
        />
      ))}
    </MediaScroller>
  );
}
