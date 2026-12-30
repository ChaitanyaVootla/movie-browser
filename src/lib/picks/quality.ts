/*
 * "Worth recommending": the quality floors for OUR PICKS, everywhere on the site
 * (DESIGN.md -> Home page -> Fact lists and our picks). Pure, server and client.
 *
 * Fact lists (trending, top 10, in theaters, coming soon...) are reported as
 * they are and use none of this. Our picks (tonight's pick, Streaming now, Just
 * added) never offer a poorly rated title to anyone, nor (client side, after
 * hydration, `useViewerHistory`) one the viewer has watched or disliked. A title
 * page's Similar / Recommended rows take the quality floor only: they keep what
 * the viewer has seen, marked on the card.
 *
 * Why the numbers differ:
 * - `PICK_FLOOR` (6.5, 200 votes): the home page CHOOSES these from a large,
 *   popular pool, so it can afford to be strict, and it can lean on IMDb / Rotten
 *   Tomatoes for the films it shows large.
 * - `JUST_ADDED_FLOOR` (6.0, 50): new arrivals have few votes yet.
 * - `SIMILAR_FLOOR` (5.5, 20, and a title with too few votes to judge is KEPT):
 *   a title page's Similar rows are TMDB's own list for one title, often long-tail
 *   and niche; a strict floor would empty them. It removes the plainly poor only.
 */

import type { ExternalRating } from "@/types";


export interface Floor {
  /** TMDB average, 0 to 10. */
  minAverage: number;
  /** Votes behind that average, so a handful of fans cannot carry a film. */
  minVotes: number;
}

/** Streaming now and the pick pool. The TMDB list itself is asked for 6.0+ with 200+ votes. */
export const PICK_FLOOR: Floor = { minAverage: 6.5, minVotes: 200 };
/** Just added: new films have few votes, so the floor is lower (and relaxed when a list runs short). */
export const JUST_ADDED_FLOOR: Floor = { minAverage: 6.0, minVotes: 50 };
/** The relaxed Just added floor, used only to bring a service's list back up to four. */
export const JUST_ADDED_RELAXED: Floor = { minAverage: 5.5, minVotes: 20 };

export function passesFloor(t: { rating: number; votes: number }, floor: Floor): boolean {
  return t.rating >= floor.minAverage && t.votes >= floor.minVotes;
}

/** A stored score (0 to 100), by the label `combineRatings` gives it. */
function scoreOf(ratings: readonly ExternalRating[], name: string): number | null {
  const r = ratings.find((x) => x.name === name);
  const n = r ? Number(r.rating) : NaN;
  return Number.isFinite(n) ? n : null;
}

/** Plainly bad by the critics or IMDb, whatever TMDB says: Rotten Tomatoes under 40%, IMDb under 5.5. */
export function plainlyBad(ratings: readonly ExternalRating[]): boolean {
  const rt = scoreOf(ratings, "Rotten Tomatoes");
  const imdb = scoreOf(ratings, "IMDb");
  return (rt != null && rt < 40) || (imdb != null && imdb < 55);
}

/** Well liked elsewhere: IMDb 7.0+ or Rotten Tomatoes 70%+. Lets a film just under the TMDB floor in. */
function likedElsewhere(ratings: readonly ExternalRating[]): boolean {
  const rt = scoreOf(ratings, "Rotten Tomatoes");
  const imdb = scoreOf(ratings, "IMDb");
  return (imdb != null && imdb >= 70) || (rt != null && rt >= 70);
}

/**
 * Good enough for one of our picks: over the floor (or just under it and well
 * liked on IMDb or Rotten Tomatoes), and not plainly bad there.
 */
export function goodEnoughPick(t: { rating: number; votes: number; ratings: readonly ExternalRating[] }): boolean {
  if (plainlyBad(t.ratings)) return false;
  if (passesFloor(t, PICK_FLOOR)) return true;
  return t.votes >= PICK_FLOOR.minVotes && t.rating >= 6.0 && likedElsewhere(t.ratings);
}

/**
 * A Just added list: the films over the floor, in their order. When fewer than
 * `min` pass, films over the relaxed floor are added back (still in the list's
 * own order) until it holds `min`.
 */
export function floorJustAdded<T extends { id: number; rating: number; votes: number }>(
  items: readonly T[],
  min = 4
): T[] {
  const chosen = new Set(items.filter((t) => passesFloor(t, JUST_ADDED_FLOOR)).map((t) => t.id));
  for (const t of items) {
    if (chosen.size >= min) break;
    if (!chosen.has(t.id) && passesFloor(t, JUST_ADDED_RELAXED)) chosen.add(t.id);
  }
  return items.filter((t) => chosen.has(t.id));
}


/** A title page's Similar / Recommended rows: rated by at least 20 and below 5.5 = poorly rated. */
export const SIMILAR_FLOOR: Floor = { minAverage: 5.5, minVotes: 20 };

/** Poorly rated by enough people to say so (a title with too few votes is kept). */
export function isPoorlyRated(t: { vote_average: number; vote_count: number }, floor: Floor = SIMILAR_FLOOR): boolean {
  return t.vote_count >= floor.minVotes && t.vote_average < floor.minAverage;
}
