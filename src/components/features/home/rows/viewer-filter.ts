/*
 * Which titles OUR PICKS show (DESIGN.md -> Home page -> Fact lists and our
 * picks). Pure, so the server floor and the client's per-viewer filter are
 * testable without either.
 *
 * Fact lists (Top 10, trending, trailers, in theaters, coming soon,
 * anniversaries, people) are reported as they are: none of this applies there.
 */

import { isDislikedRating, type ViewerPredicates } from "@/lib/features/seen";

/* ───────────────────── 1. Quality floor (server, for everyone) ───────────────────── */

// The floors live in ONE module shared with the title pages' Similar rows.
export {
  JUST_ADDED_FLOOR,
  JUST_ADDED_RELAXED,
  PICK_FLOOR,
  floorJustAdded,
  goodEnoughPick,
  passesFloor,
  plainlyBad,
  type Floor,
} from "@/lib/picks/quality";

/* ───────────────────── 2. The viewer's own history (client) ───────────────────── */

/** The predicates the filter needs (the shared layer's `useViewerHistory` provides them). */
export type ViewerHistory = ViewerPredicates;
export { isDislikedRating };

/**
 * The `show` titles a viewer sees: without history (a guest, the server HTML,
 * the first client render), the first `show` in order; with it, the first
 * `show` they have neither watched nor disliked. Fewer when fewer are left,
 * never padded with ones they have seen.
 */
export function visibleForViewer<T extends { id: number; mediaType: "movie" | "tv" }>(
  items: readonly T[],
  show: number,
  history: ViewerHistory | null
): T[] {
  if (!history) return items.slice(0, show);
  return items.filter((t) => !history.watched(t.id, t.mediaType) && !history.disliked(t.id, t.mediaType)).slice(0, show);
}
