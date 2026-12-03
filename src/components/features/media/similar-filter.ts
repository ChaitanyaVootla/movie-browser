/**
 * "Similar" / "Recommended" / "More like this" on a title page are OUR
 * recommendation, not a fact list, so (owner rule, Dec 2026) they must not
 * offer what the viewer has already watched or disliked, nor titles the
 * audience rated poorly. Pure, so it is testable and the same on server and
 * client.
 *
 * - The audience floor applies to everyone, in the cached HTML too: it does not
 *   depend on the viewer. A title with too few votes to judge (new, unreleased)
 *   is kept.
 * - The viewer's own history applies only after the user store has hydrated
 *   (`history` is null before that, and always for guests), so the server HTML
 *   and the first client render are identical.
 */

// The floor and the predicate live with the home page's floors (one module, `@/lib/picks/quality`).
import { SIMILAR_FLOOR, isPoorlyRated as poorlyRatedBy } from "@/lib/picks/quality";
export { SIMILAR_FLOOR };

export interface SimilarCandidate {
  id: number;
  vote_average: number;
  vote_count: number;
}

export interface SimilarHistory {
  watched: (id: number, mediaType: "movie" | "series") => boolean;
  disliked: (id: number, mediaType: "movie" | "series") => boolean;
}

export function isPoorlyRated(item: SimilarCandidate): boolean {
  return poorlyRatedBy(item, SIMILAR_FLOOR);
}

export function filterRecommendations<T extends SimilarCandidate>(
  items: T[],
  mediaType: "movie" | "series",
  history: SimilarHistory | null
): T[] {
  return items.filter(
    (item) =>
      !isPoorlyRated(item) &&
      !(history && (history.watched(item.id, mediaType) || history.disliked(item.id, mediaType)))
  );
}
