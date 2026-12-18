/**
 * The season a series detail page opens on: the latest regular season
 * (season_number > 0) that has episodes, else the latest regular season, else
 * the first listed (specials-only shows).
 *
 * Skipping empty seasons matters since announced seasons are stored (Dec 2026):
 * TMDB lists an upcoming season with 0 episodes until its episodes are entered,
 * and opening on it would show an empty episode row. It still shows in the
 * picker; it becomes the default once TMDB lists its episodes.
 *
 * Shared by the server render (which inlines that season's episodes into the
 * ISR HTML) and SeasonSelector (which decides whether it still has to fetch).
 * They MUST agree, or the inlined episodes would belong to the wrong season.
 */
export function getDefaultSeasonNumber(
  seasons: ReadonlyArray<{ season_number: number; episode_count?: number | null }>
): number {
  const regular = seasons.filter((s) => s.season_number > 0);
  const withEpisodes = regular.filter((s) => s.episode_count == null || s.episode_count > 0);
  const chosen = withEpisodes[withEpisodes.length - 1] ?? regular[regular.length - 1] ?? seasons[0];
  return chosen?.season_number ?? 1;
}
