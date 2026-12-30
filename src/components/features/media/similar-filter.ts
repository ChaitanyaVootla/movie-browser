/**
 * "Similar" / "Recommended" / "More like this" on a title page: the related
 * titles, minus the ones the audience rated poorly. Pure, so it is testable and
 * the same on server and client.
 *
 * - The audience floor applies to everyone, in the cached HTML too: it does not
 *   depend on the viewer. A title with too few votes to judge (new, unreleased)
 *   is kept.
 * - The viewer's own history does NOT filter these rows (owner, 30 Dec 2026).
 *   They did drop watched and disliked titles, but a list of about 15 came out
 *   empty for anyone who has seen a lot. The cards mark a watched title in place.
 */

// The floor and the predicate live with the home page's floors (one module, `@/lib/picks/quality`).
import { SIMILAR_FLOOR, isPoorlyRated as poorlyRatedBy } from "@/lib/picks/quality";
export { SIMILAR_FLOOR };

export interface SimilarCandidate {
  id: number;
  vote_average: number;
  vote_count: number;
}

export function isPoorlyRated(item: SimilarCandidate): boolean {
  return poorlyRatedBy(item, SIMILAR_FLOOR);
}

export function filterRecommendations<T extends SimilarCandidate>(items: T[]): T[] {
  return items.filter((item) => !isPoorlyRated(item));
}
