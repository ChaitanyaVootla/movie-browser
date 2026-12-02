import "server-only";

import {
  NO_HOOKS,
  cleanHook,
  hookKey,
  uniqueRefs,
  type TitleHooks,
  type TitleRef,
} from "@/lib/features/title-hooks";
import { dataLogger } from "@/lib/logger";
import { prisma } from "@/server/db/postgres";

/*
 * AI one-liners for a handful of titles, for the Spotlight pages: the lead card
 * of each ranked list, the top box office rows, the film of each month.
 *
 * - READ-ONLY, and two queries at most (one per media type), selecting the id
 *   and the hook alone. `getAIDataBatch` loads every insight row of every
 *   title; a page that wants twenty sentences must not.
 * - Never generates anything. A title without AI data has no hook here, and
 *   gets one the usual way, when someone opens its page (progressive
 *   enrichment). No AI runs on these render paths.
 * - Fails open: these pages are built from TMDB and must render with the
 *   database down (and locally with no database at all). An error is logged
 *   and the page renders without one-liners.
 * - Capped: a caller that passes a whole list by mistake costs one bounded
 *   query, not a table scan.
 */

const log = dataLogger.child({ service: "title-hooks" });

/** Most titles one page may ask about. */
export const MAX_HOOK_TITLES = 60;

export async function getTitleHooks(
  titles: readonly (TitleRef | null | undefined)[]
): Promise<TitleHooks> {
  const refs = uniqueRefs(titles).slice(0, MAX_HOOK_TITLES);
  if (refs.length === 0) return NO_HOOKS;
  const movieIds = refs.filter((ref) => ref.mediaType === "movie").map((ref) => ref.id);
  const seriesIds = refs.filter((ref) => ref.mediaType === "series").map((ref) => ref.id);
  try {
    const [movies, series] = await Promise.all([
      movieIds.length > 0
        ? prisma.aiData.findMany({
            where: { movieId: { in: movieIds }, hook: { not: null } },
            select: { movieId: true, hook: true },
          })
        : [],
      seriesIds.length > 0
        ? prisma.aiData.findMany({
            where: { seriesId: { in: seriesIds }, hook: { not: null } },
            select: { seriesId: true, hook: true },
          })
        : [],
    ]);
    const hooks: Record<string, string> = {};
    for (const row of movies) {
      const hook = cleanHook(row.hook);
      if (row.movieId !== null && hook)
        hooks[hookKey({ id: row.movieId, mediaType: "movie" })] = hook;
    }
    for (const row of series) {
      const hook = cleanHook(row.hook);
      if (row.seriesId !== null && hook) {
        hooks[hookKey({ id: row.seriesId, mediaType: "series" })] = hook;
      }
    }
    return hooks;
  } catch (error: unknown) {
    log.warn(
      { error: error instanceof Error ? error.message : String(error), titles: refs.length },
      "title_hooks_unavailable"
    );
    return NO_HOOKS;
  }
}
