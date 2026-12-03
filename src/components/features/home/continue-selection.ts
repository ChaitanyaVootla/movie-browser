import type { ViewerPredicates } from "@/lib/features/seen";
import type { UpNextItemDTO } from "@/types/social";

/*
 * What "Continue watching" holds (pure, tested): only things the viewer can
 * actually continue. The next episode of every show they are watching (Up
 * Next), then the titles they last opened a service for (the store's list),
 * minus:
 * - a series already in Up Next (one card a title);
 * - a film they have since marked watched, or a series watched to the end:
 *   a finished title is not something to continue.
 */

export interface ContinueCandidate {
  itemId: number;
  isMovie: boolean;
}

export function continueItems<T extends ContinueCandidate>(
  upNext: readonly Pick<UpNextItemDTO, "seriesId">[],
  stored: readonly T[],
  history: Pick<ViewerPredicates, "watched"> | null
): T[] {
  const upNextIds = new Set(upNext.map((u) => u.seriesId));
  return stored.filter((c) => {
    if (!c.isMovie && upNextIds.has(c.itemId)) return false;
    if (history?.watched(c.itemId, c.isMovie ? "movie" : "series")) return false;
    return true;
  });
}
