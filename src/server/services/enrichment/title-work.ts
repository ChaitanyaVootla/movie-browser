/**
 * Which titles have background work running RIGHT NOW in this process:
 * a hydration background refresh (TMDB refetch, ratings scrape, upsert) or a
 * progressive AI enrichment (queued or calling the LLM).
 *
 * The SSE enrich stream (`/api/[mediaType]/[id]/enrich`) reads this to decide
 * whether anything is on its way. Before Dec 2026 it guessed from PG state
 * ("no AI row yet = AI is coming"), but AI is only generated for titles with
 * popularity >= 10 and only when a refresh actually runs. ~1.25M long-tail
 * titles will never get AI, so every visit to one showed "Updating" for the
 * stream's full 120 s and held an origin connection slot the whole time.
 *
 * Lives on `globalThis` because the route handler and the page renders that
 * start the work can be separate module instances in one Next process (same
 * reason as the purge queue and the ISR registry). A count, not a set, so a
 * refresh that hands off to enrichment never reads as idle in between: the
 * enrichment begins before the refresh's own `finally` ends.
 */

type MediaType = "movie" | "series";

const REGISTRY_KEY = Symbol.for("movie-browser.title-work-in-flight");

function registry(): Map<string, number> {
  const g = globalThis as Record<symbol, unknown>;
  const existing = g[REGISTRY_KEY];
  if (existing instanceof Map) return existing as Map<string, number>;
  const created = new Map<string, number>();
  g[REGISTRY_KEY] = created;
  return created;
}

function key(mediaType: MediaType, id: number): string {
  return `${mediaType}:${id}`;
}

/**
 * Mark work as started for a title. Returns the matching `end`, which is
 * idempotent so a double call in a `finally` can never drive the count below
 * the real number of jobs.
 */
export function beginTitleWork(mediaType: MediaType, id: number): () => void {
  const k = key(mediaType, id);
  const map = registry();
  map.set(k, (map.get(k) ?? 0) + 1);
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    const left = (map.get(k) ?? 1) - 1;
    if (left <= 0) map.delete(k);
    else map.set(k, left);
  };
}

export function isTitleWorkInFlight(mediaType: MediaType, id: number): boolean {
  return (registry().get(key(mediaType, id)) ?? 0) > 0;
}
