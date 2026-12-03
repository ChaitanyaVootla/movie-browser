/**
 * Shapes the /search results for an image-led page: titles become the site's
 * own poster cards (`MediaCard`, the same card as /browse), people a row of
 * round portraits. Pure, so it is testable without rendering.
 */
import type { MovieListItem, SeriesListItem } from "@/types";
import type { HybridSearchResult } from "@/lib/search/hybrid";

export type SearchTitle = HybridSearchResult & { mediaType: "movie" | "series" };
export type SearchPerson = HybridSearchResult & { mediaType: "person" };

export interface SplitResults {
  titles: SearchTitle[];
  people: SearchPerson[];
  /** The best match is a person ("tom hanks"): show the people before the titles. */
  peopleFirst: boolean;
}

function isPerson(r: HybridSearchResult): r is SearchPerson {
  return r.mediaType === "person";
}

/** Keeps the ranking within each group; the top result decides which group leads. */
export function splitResults(results: HybridSearchResult[]): SplitResults {
  const titles: SearchTitle[] = [];
  const people: SearchPerson[] = [];
  for (const r of results) {
    if (isPerson(r)) people.push(r);
    else titles.push(r as SearchTitle);
  }
  return { titles, people, peopleFirst: results.length > 0 && isPerson(results[0]) };
}

/**
 * The list-item shape `MediaCard` takes. Search knows only the YEAR of a title,
 * so the date is left empty on purpose: a made-up "YYYY-01-01" would drive the
 * card's release-state chip ("Coming…" / "New") from a false date. The year is
 * the card's one line instead (`titleSubtitle`).
 */
export function toCardItem(r: SearchTitle): MovieListItem | SeriesListItem {
  const common = {
    id: r.id,
    poster_path: r.posterPath,
    backdrop_path: null,
    vote_average: r.voteAverage ?? 0,
    vote_count: r.voteCount ?? 0,
    popularity: r.popularity ?? 0,
    adult: false,
  };
  return r.mediaType === "movie"
    ? { ...common, title: r.title, release_date: "", media_type: "movie" }
    : { ...common, name: r.title, first_air_date: "", media_type: "tv" };
}

/** One line under the card: "2021", "Series, 2024", "Series". */
export function titleSubtitle(r: SearchTitle): string | undefined {
  if (r.mediaType === "series") return r.year ? `Series, ${r.year}` : "Series";
  return r.year ?? undefined;
}
