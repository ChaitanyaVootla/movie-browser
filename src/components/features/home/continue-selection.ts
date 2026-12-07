import type { UpNextItemDTO } from "@/types/social";

/*
 * What "Continue watching" holds (pure, tested): the next episode of every show
 * the viewer is watching (Up Next), then the titles they last opened a service
 * for (the store's list), minus a series already in Up Next (one card a title).
 *
 * A title the viewer has marked watched STAYS. Opening a service for it again is
 * a rewatch, and hiding it made the row look broken right after "Watch on
 * Netflix" (owner report, Dec 7 2026). The list is the viewer's own, newest
 * first, capped at 10 on the server.
 */

export interface ContinueCandidate {
  itemId: number;
  isMovie: boolean;
}

export function continueItems<T extends ContinueCandidate>(
  upNext: readonly Pick<UpNextItemDTO, "seriesId">[],
  stored: readonly T[]
): T[] {
  const upNextIds = new Set(upNext.map((u) => u.seriesId));
  return stored.filter((c) => c.isMovie || !upNextIds.has(c.itemId));
}
