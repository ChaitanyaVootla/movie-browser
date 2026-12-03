"use client";

import { History, PlayCircle } from "lucide-react";
import { useSafeSession } from "@/hooks/use-safe-session";
import { useAnalytics } from "@/hooks/use-analytics";
import { cn, getDisplayTitle, getMediaHrefFromItem, isMovieItem } from "@/lib/utils";
import { useUserStore, selectContinueWatching, selectRecents, selectIsHydrated } from "@/stores/user";
import type { ContinueWatchingItem, RecentItem } from "@/stores/user";
import { MediaScroller } from "@/components/features/media/media-scroller";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { BackdropTile, PERSONAL_TILE, PosterTile } from "./rows/cards";
import type { TileTitle } from "./rows/art";
import { upNextTile, useUpNext } from "./up-next-section";
import { continueItems } from "./continue-selection";
import { useViewerHistory } from "@/components/features/media/viewer-state";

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
 * "Continue watching": the next episode of every show the viewer is watching
 * (Up Next, `getUpNext`) and then the titles they last opened a service for
 * (the store's continue-watching list), one card per title, never a title they
 * have since finished (`continueItems`). Episodes resume the series page at that
 * episode; the others open the service, as before. No grey and no chip: every
 * card in this row is something to continue.
 */
export function ContinueWatchingSection() {
  const { status } = useSafeSession();
  const { trackAction } = useAnalytics();
  const isHydrated = useUserStore(selectIsHydrated);
  const continueWatching = useUserStore(selectContinueWatching);
  const upNext = useUpNext(status === "authenticated");
  const history = useViewerHistory();

  if (status !== "authenticated") return null;
  const heading = (
    <SectionHeading icon={<PlayCircle className="h-5 w-5 text-brand" />}>Continue watching</SectionHeading>
  );
  if (!isHydrated || upNext === null) return <RowSkeleton heading={heading} />;

  const rest = continueItems(upNext, continueWatching, history);
  const count = upNext.length + rest.length;
  if (count === 0) return null;
  const width = cn(PERSONAL_TILE, count < FILL_BELOW && FILL_CARD);

  return (
    <MediaScroller title={heading} contentPadding="" showControls={count > 4}>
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
        return (
          <BackdropTile
            key={`cw-${item.itemId}-${item.isMovie}`}
            item={tile}
            size="lg"
            heading="none"
            caption
            sub={item.watchProviderName ? `On ${item.watchProviderName}` : "Continue watching"}
            href={external ? item.watchLink : tile.href}
            external={external}
            label={item.watchProviderName ? `${tile.title}, watch on ${item.watchProviderName}` : tile.title}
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
    </MediaScroller>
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
