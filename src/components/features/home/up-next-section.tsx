"use client";

import { useEffect, useState } from "react";
import { ListVideo } from "lucide-react";
import { useSafeSession } from "@/hooks/use-safe-session";
import { useAnalytics } from "@/hooks/use-analytics";
import { MediaScroller } from "@/components/features/media/media-scroller";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { getUpNext } from "@/server/actions/tracking";
import { isStaleServerActionError, recoverFromStaleAction } from "@/lib/stale-action";
import { cn, getMediaPath } from "@/lib/utils";
import { resumeQuery } from "@/lib/series-resume";
import { episodeCode } from "@/lib/tracking-format";
import { CDN_IMAGE_BASE, TMDB_IMAGE_BASE } from "@/lib/constants";
import type { UpNextItemDTO } from "@/types/social";
import { BackdropTile, PERSONAL_TILE } from "./rows/cards";
import type { TileTitle } from "./rows/art";

/**
 * The viewer's Up Next items (next unwatched episode of each WATCHING /
 * REWATCHING show), fetched once per mount through the POST action. Null while
 * loading, [] for guests' never-run request, an error, or nothing to show.
 */
export function useUpNext(enabled: boolean, limit = 12): UpNextItemDTO[] | null {
  const [items, setItems] = useState<UpNextItemDTO[] | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    getUpNext(limit)
      .then((data) => {
        if (!cancelled) setItems(data);
      })
      .catch((error: unknown) => {
        if (isStaleServerActionError(error)) {
          recoverFromStaleAction();
          return;
        }
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, limit]);
  return items;
}

/** The card's title, image list and resume link for one Up Next item. */
export function upNextTile(item: UpNextItemDTO): { tile: TileTitle; sources: string[]; sub: string } {
  return {
    tile: {
      id: item.seriesId,
      mediaType: "tv",
      title: item.seriesName,
      href: `${getMediaPath("series", item.seriesId, item.seriesName)}?${resumeQuery(item.seasonNumber, item.episodeNumber)}`,
      posterPath: null,
      backdropPath: null,
    },
    // Our CDN backdrop first: image.tmdb.org is unreachable on some networks
    // (Nov 2026: cards showed the broken-image icon on a phone), then the still.
    sources: [
      `${CDN_IMAGE_BASE}/series/${item.seriesId}/backdrop.webp`,
      ...(item.episodeStillPath ? [`${TMDB_IMAGE_BASE}/w780${item.episodeStillPath}`] : []),
    ],
    sub: [
      episodeCode(item.seasonNumber, item.episodeNumber),
      item.episodeName,
      item.episodesLeft > 1 ? `${item.episodesLeft} left` : null,
    ]
      .filter(Boolean)
      .join(" · "),
  };
}


/**
 * "Up Next" on its own (the Library page). On the home page Up Next is merged
 * into "Continue watching" (`continue-section.tsx`). Client island: the pages
 * are cached, so this fetches per viewer after mount.
 */
export function UpNextSection({
  title = "Up Next",
  onCount,
}: {
  title?: string;
  /** Reports the loaded item count (0 on empty/error) — lets a parent render an
   *  empty state when this section self-hides. */
  onCount?: (count: number) => void;
} = {}) {
  const { status } = useSafeSession();
  const { trackAction } = useAnalytics();
  const items = useUpNext(status === "authenticated");

  useEffect(() => {
    if (items !== null) onCount?.(items.length);
    // onCount is a stable callback from the parent; intentionally not a dep.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  if (status !== "authenticated") return null;
  const heading = <SectionHeading icon={<ListVideo className="h-5 w-5 text-brand" />}>{title}</SectionHeading>;

  if (items === null) {
    return (
      <section className="space-y-4">
        {heading}
        <div className="flex gap-4 overflow-hidden">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={cn("flex-shrink-0 space-y-2", PERSONAL_TILE)}>
              <Skeleton className="aspect-video rounded-xl" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (items.length === 0) return null;

  return (
    <MediaScroller title={heading} showControls={items.length > 4} contentPadding="">
      {items.map((item, i) => {
        const { tile, sources, sub } = upNextTile(item);
        return (
          <BackdropTile
            key={`${item.seriesId}-${item.seasonNumber}-${item.episodeNumber}`}
            item={tile}
            sources={sources}
            heading="none"
            caption
            sub={sub}
            className={PERSONAL_TILE}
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
    </MediaScroller>
  );
}
