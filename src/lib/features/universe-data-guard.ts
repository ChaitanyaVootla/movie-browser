import "server-only";

import type { Universe } from "@/lib/universes";
import { hydrateEntries } from "@/server/services/universes/hydrate";
import { getPrepData } from "@/server/services/universes/prep";

/** One curated title may legitimately have nothing on TMDB yet. More than that is an outage. */
const MAX_UNHYDRATED_ENTRIES = 1;

/**
 * Refuses to render a universe page without its TMDB data.
 *
 * The services never throw: a failed call becomes a curated-only entry or an
 * empty cast, which is right for one missing title and wrong for all of them.
 * A page rendered that way looks finished to Next, so ISR would cache the blank
 * version for a day. Throwing instead makes the render a 500, which is not
 * cached: a first render is retried by the next request, and a revalidation
 * keeps serving the previous good copy.
 *
 * The page component makes the same calls again right after; they are answered
 * from the cache this check just filled.
 */
export async function assertUniverseData(universe: Universe): Promise<void> {
  if (universe.template === "prep") {
    const data = await getPrepData(universe);
    if (data.characters.length === 0) {
      throw new Error(`universe_data_unavailable: ${universe.slug} has no cast from TMDB`);
    }
    return;
  }
  const entries = await hydrateEntries(universe);
  // An entry TMDB did not answer for carries none of these (see `fallbackEntry`).
  const unhydrated = entries.filter(
    (entry) => !entry.posterPath && !entry.backdropPath && !entry.releaseDate
  ).length;
  if (entries.length > 0 && unhydrated > Math.min(MAX_UNHYDRATED_ENTRIES, entries.length - 1)) {
    throw new Error(
      `universe_data_unavailable: ${universe.slug} got no TMDB data for ${unhydrated} of ${entries.length} titles`
    );
  }
}
