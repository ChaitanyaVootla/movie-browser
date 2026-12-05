/**
 * Quick picks ("lenses") at the top of /browse: one tap sets a whole, tuned
 * combination of filters. Dates are computed from `today` ("YYYY-MM-DD", from
 * `useToday`), never from the clock, so the active pick is stable on render.
 */
import type { MediaKind } from "./options";
import { clean, sameRequest, DEFAULT_SORT, type BrowseParams } from "./state";

export interface Lens {
  key: string;
  /** Chip text. */
  label: string;
  /** Page title while this pick is the whole filter set. */
  title: string;
  params: Omit<BrowseParams, "media_type">;
}

/** "YYYY-MM-DD" plus `days` (negative to go back), in UTC so it never shifts. */
export function addDays(day: string, days: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

export function lensesFor(media: MediaKind, today: string): Lens[] {
  if (media === "tv") {
    return [
      {
        key: "popular",
        label: "Popular",
        title: "Popular series",
        params: { sort_by: DEFAULT_SORT },
      },
      {
        key: "top",
        label: "Top rated",
        title: "Top-rated series",
        params: { sort_by: "vote_average.desc", "vote_count.gte": 500 },
      },
      {
        key: "gems",
        label: "Hidden gems",
        title: "Hidden-gem series",
        params: {
          sort_by: "vote_average.desc",
          "vote_average.gte": 7.5,
          "vote_count.gte": 50,
          "vote_count.lte": 500,
        },
      },
      {
        key: "new",
        label: "New shows",
        title: "New series",
        params: {
          sort_by: DEFAULT_SORT,
          "first_air_date.gte": addDays(today, -60),
          "first_air_date.lte": today,
        },
      },
      {
        key: "airing",
        label: "Still airing",
        title: "Series still airing",
        params: { sort_by: DEFAULT_SORT, with_status: "0" },
      },
      {
        key: "mini",
        label: "Miniseries",
        title: "Top-rated miniseries",
        params: { sort_by: "vote_average.desc", with_type: "2", "vote_count.gte": 100 },
      },
    ];
  }
  return [
    {
      key: "popular",
      label: "Popular",
      title: "Popular movies",
      params: { sort_by: DEFAULT_SORT },
    },
    {
      key: "top",
      label: "Top rated",
      title: "Top-rated movies",
      params: { sort_by: "vote_average.desc", "vote_count.gte": 1000 },
    },
    {
      key: "gems",
      label: "Hidden gems",
      title: "Hidden-gem movies",
      params: {
        sort_by: "vote_average.desc",
        "vote_average.gte": 7.3,
        "vote_count.gte": 100,
        "vote_count.lte": 1000,
      },
    },
    {
      key: "new",
      label: "New releases",
      title: "New releases",
      params: {
        sort_by: DEFAULT_SORT,
        "primary_release_date.gte": addDays(today, -45),
        "primary_release_date.lte": today,
      },
    },
    {
      key: "soon",
      label: "Coming soon",
      title: "Movies coming soon",
      params: {
        sort_by: DEFAULT_SORT,
        "primary_release_date.gte": addDays(today, 1),
        "primary_release_date.lte": addDays(today, 180),
      },
    },
    {
      key: "classics",
      label: "Classics",
      title: "Classic movies",
      params: { sort_by: "vote_count.desc", year_lte: 1979, "vote_average.gte": 7.5 },
    },
    {
      key: "short",
      label: "Under 90 minutes",
      title: "Movies under 90 minutes",
      params: {
        sort_by: DEFAULT_SORT,
        "with_runtime.lte": 89,
        "vote_average.gte": 6.5,
        "vote_count.gte": 200,
      },
    },
  ];
}

/** The params a lens produces; the viewer's library hides survive it. */
export function applyLens(params: BrowseParams, lens: Lens): BrowseParams {
  return clean({
    media_type: params.media_type,
    ...lens.params,
    hideWatched: params.hideWatched,
    hideWatchlist: params.hideWatchlist,
    hideDisliked: params.hideDisliked,
  });
}

/** The lens whose filters are exactly the current ones, if any. */
export function activeLens(params: BrowseParams, lenses: Lens[]): Lens | null {
  return lenses.find((l) => sameRequest(applyLens(params, l), params)) ?? null;
}
