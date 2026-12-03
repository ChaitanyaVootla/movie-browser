import type { Episode } from "@/types";
import { daysSince } from "@/lib/release-state";

/** A last episode is news for this long after it aired; after that it is just the season row's last card. */
export const NEW_EPISODE_DAYS = 14;

/**
 * Which episode the entry strip names: the next one while it is still to come,
 * else the last one while it is new, else none. Pure (today is a parameter).
 */
export function pickEntryEpisode(
  nextEpisode: Episode | null | undefined,
  lastEpisode: Episode | null | undefined,
  today: string | null
): Episode | null {
  if (!today) return null;
  // The next episode from its air day on ("Airs today" counts).
  const until = nextEpisode?.air_date ? daysSince(nextEpisode.air_date, today) : null;
  if (nextEpisode && until !== null && until <= 0) return nextEpisode;
  const since = lastEpisode?.air_date ? daysSince(lastEpisode.air_date, today) : null;
  if (lastEpisode && since !== null && since >= 0 && since <= NEW_EPISODE_DAYS) return lastEpisode;
  return null;
}
