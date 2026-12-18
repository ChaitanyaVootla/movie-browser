/**
 * Which titles get a progressive AI write-up, and how often a title whose
 * write-up is missing may be retried. Pure: no I/O, no clock reads.
 *
 * Eligible = has an overview AND (popularity >= 10 OR TMDB votes >= 100).
 * Popularity alone (the rule until Dec 2026) skipped classics: TMDB popularity
 * tracks CURRENT attention, so a well-known older film with thousands of votes
 * sits at 2-8 and never got AI. Measured on prod (Dec 18 2026): ~9.8k movies and
 * ~490 series below popularity 10 have 100+ votes and no AI. At ~$0.0012 a
 * write-up (Kimi K2.5, Flex) that is ~$12 once, paid only as titles are visited.
 * The vote floor is the cost lever: below 100 votes the pool is ~850k titles.
 */

export const MIN_POPULARITY_FOR_ENRICHMENT = 10;

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

/** TMDB vote count that qualifies a title regardless of popularity. 0 disables the arm. */
export const MIN_VOTES_FOR_ENRICHMENT = envInt("AI_ENRICH_MIN_VOTES", 100);

export interface EligibilityInput {
  overview?: string | null;
  popularity?: number | null;
  vote_count?: number | null;
}

export type EnrichmentSkipReason = "no-overview" | "low-signal";

export function enrichmentSkipReason(
  data: EligibilityInput,
  minVotes: number = MIN_VOTES_FOR_ENRICHMENT
): EnrichmentSkipReason | null {
  if (!data.overview?.trim()) return "no-overview";
  if ((data.popularity ?? 0) >= MIN_POPULARITY_FOR_ENRICHMENT) return null;
  if (minVotes > 0 && (data.vote_count ?? 0) >= minVotes) return null;
  return "low-signal";
}

/**
 * At most one catch-up attempt per title per window. A write-up that fails
 * (bad JSON, empty insights, LLM error) stores nothing, so without this every
 * crawler visit to that title would pay for another LLM call.
 * Bounded: the oldest entry is dropped past `maxEntries` (Map keeps insertion order).
 */
export class AttemptThrottle {
  private readonly attempts = new Map<string, number>();

  constructor(
    private readonly windowMs: number,
    private readonly maxEntries: number
  ) {}

  /** True (and records the attempt) when `key` was not attempted within the window. */
  tryAcquire(key: string, now: number): boolean {
    const last = this.attempts.get(key);
    if (last !== undefined && now - last < this.windowMs) return false;
    this.attempts.delete(key);
    this.attempts.set(key, now);
    while (this.attempts.size > this.maxEntries) {
      const oldest = this.attempts.keys().next().value;
      if (oldest === undefined) break;
      this.attempts.delete(oldest);
    }
    return true;
  }

  get size(): number {
    return this.attempts.size;
  }
}
