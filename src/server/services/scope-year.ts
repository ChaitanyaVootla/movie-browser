import "server-only";

import { cache } from "react";
import { SCOPE_COUNTS } from "@/lib/features/scope-counts.generated";
import { loadMonths, type MonthAnswer } from "@/lib/features/scope-months";
import {
  LANGUAGE_HOMES,
  crossRowHasLink,
  neighbourYears,
  scopeByCode,
  scopePath,
  yearHasPage,
  type Scope,
} from "@/lib/features/scopes";
import {
  buildGenres,
  dedupe,
  discover,
  discoverOrNull,
  filmQuery,
  filmRevenue,
  homeReleaseQuery,
  isCredibleGross,
  languageName,
  seriesQuery,
  toTitle,
  todayIso,
  type GenreRow,
  type List,
  type ListItem,
  type YearTitle,
} from "@/server/services/year-metrics";
import type { YearMonth } from "@/server/services/year-review";

/**
 * A country in a year, or a language in a year: the data behind
 * `/country/{slug}/{year}` and `/language/{slug}/{year}`. ONE function for both
 * scopes; the scope only changes which TMDB query "its films" is.
 *
 * WHAT IS COUNTED (the definitions are in year-review/definitions.ts):
 * - a country: its own cinema releases, `homeReleaseQuery`, the same count the
 *   year review's countries lens shows (so India 2026 reads the same on both);
 * - a language: films by the one definition of a film (`filmQuery`: 60 minutes
 *   or more, at least one TMDB vote, no TV movies, stand-up or concert films,
 *   released) whose original language on TMDB is that language.
 *
 * COST. These pages exist for 77 scopes x every year since 1970, and crawlers
 * walk long tails, so a page is a small, FIXED number of cached TMDB calls:
 * `MAX_CALLS`, twenty-six. Do not add a call without taking one away.
 *
 *    1  the scope's films, most TMDB votes first   count, most voted, hero stills
 *    1  the same films by reported gross
 *    1  the same films by TMDB score, above the vote floor
 *    1  the scope's series that premiered in the year
 *   12  at most: one per month that has begun, the same films by the month of
 *       their first release (the month's exact count and its most voted film)
 *    2  at most: the count for the year before and the year after, so the year
 *       switcher never offers a year with no page (each is that page's own
 *       first call, so a reader who follows the pill finds it cached)
 *    5  at most: the cross cut, one exact count per language (country page) or
 *       per country (language page)
 *    3  to 5: the gross of the top films by gross (whatever the cross cut
 *       leaves of eight)
 *
 * The months were once worked out from the sixty films of the ranked lists
 * ("4 of 29 opened in January"), which said nothing about when a country's
 * films open; they are exact now, at twelve calls. The genre mix still has no
 * exact answer (it would be a call per genre), so it is counted over "the
 * pool": every film the lists and the months returned, up to about 300, which
 * is ALL of the scope's films whenever no month has more than twenty.
 *
 * `getScopeLead` is the first call alone. Metadata, the 404 decision, the
 * redirect from `/country/{slug}` and the year switcher use it, so a scope with
 * too few films to have a page costs one call.
 */

/** Calls every page makes: most voted, by gross, by score, series. */
const FIXED_CALLS = 4;
const MONTH_CALLS = 12;
const NEIGHBOUR_CALLS = 2;
const MAX_CROSS = 5;
const MAX_GROSS = 5;
/** What the cross cut and the grosses share: three grosses even with five cross rows. */
const CROSS_AND_GROSS_CALLS = 8;
/** Cold TMDB calls for one page, at most. */
export const MAX_CALLS = FIXED_CALLS + MONTH_CALLS + NEIGHBOUR_CALLS + CROSS_AND_GROSS_CALLS;

const TOP_ROWS = 10;
const SERIES_ROWS = 8;
const MONTH_FILMS = 6;
const HERO_STILLS = 8;

/**
 * Votes a film needs before its TMDB score is ranked here: a tenth of the
 * votes of the scope's most voted film that year, and never fewer than this.
 * The year review's fixed floor of 1,000 would leave most of these pages empty
 * (the most voted Indian film of 2026 has under 200 votes), and one fixed low
 * floor would let a few dozen fans top the American list. Below 50 votes the
 * site shows no score at all (`toTitle`).
 */
export const SCOPE_SCORE_FLOOR_MIN = 50;

export function scopeScoreFloor(topVotes: number): number {
  return Math.max(SCOPE_SCORE_FLOOR_MIN, Math.ceil(topVotes / 100) * 10);
}

export interface ScopeGross extends YearTitle {
  revenue: number;
}

export interface ScopeCrossRow {
  /** Language code on a country page, country code on a language page. */
  code: string;
  name: string;
  /** Its own page for the year, or null when the row is too small to be sure it has one. */
  href: string | null;
  /** The scope's counted films that are also in this language, or from this country. */
  filmCount: number;
  top: YearTitle | null;
}

export interface ScopeYearData {
  scope: Scope;
  year: number;
  filmCount: number;
  /** Backdrop paths for the hero, from the most voted films. */
  stills: string[];
  mostVoted: YearTitle[];
  best: { floor: number; films: YearTitle[] };
  gross: ScopeGross[];
  series: { count: number; titles: YearTitle[] };
  /** Exact: `movieCount` is TMDB's total for the month, by first release date. */
  months: YearMonth[];
  /**
   * The films the genre mix is counted over. `whole` is true when that is
   * every film the scope has, so the page can say "all" instead of "a sample".
   */
  sample: { size: number; whole: boolean };
  genres: GenreRow[];
  cross: ScopeCrossRow[];
  /** The year before and the year after, each only when it has a page. */
  neighbours: { earlier: number | null; later: number | null };
}

const LANGUAGE_NAMES = new Intl.DisplayNames(["en"], { type: "language" });

/** The TMDB query for "this scope's films of the year", narrowed or re-sorted by `params`. */
function scopeFilmQuery(
  scope: Scope,
  year: number,
  params: Record<string, string> = {}
): Record<string, string> {
  if (scope.type === "country") return homeReleaseQuery(year, scope.code, params);
  return filmQuery({
    primary_release_year: String(year),
    with_original_language: scope.code,
    sort_by: "vote_count.desc",
    ...params,
  });
}

/**
 * The scope's films of the year, most TMDB votes first: the count and the
 * first twenty. Null when TMDB did not answer (throw; never cache that as a
 * missing page). One call.
 */
export const getScopeLead = cache((scope: Scope, year: number): Promise<List | null> => {
  return discoverOrNull("movie", scopeFilmQuery(scope, year));
});

/** The scope's counted films of the year, or null when TMDB did not answer. One call. */
export async function getScopeFilmCount(scope: Scope, year: number): Promise<number | null> {
  return (await getScopeLead(scope, year))?.total_results ?? null;
}

function monthOf(item: ListItem, year: number): number | null {
  const date = item.release_date ?? item.first_air_date ?? "";
  if (!date.startsWith(`${year}-`)) return null;
  const month = Number(date.slice(5, 7));
  return month >= 1 && month <= 12 ? month - 1 : null;
}

/**
 * The scope's films month by month, most voted first. A film is placed by its
 * PRIMARY release date (its first opening anywhere), for both scopes: every
 * counted film then falls in exactly one month, so the months add up to the
 * count. Placing a country's films by their home release date instead would
 * count a film twice when TMDB lists a limited and then a wide release.
 * One call per month that has begun (`loadMonths`).
 */
function getScopeMonths(scope: Scope, year: number): Promise<MonthAnswer<ListItem>[]> {
  return loadMonths(year, todayIso(), (range) =>
    discover(
      "movie",
      scopeFilmQuery(scope, year, {
        "primary_release_date.gte": range.from,
        "primary_release_date.lte": range.to,
      })
    )
  );
}

function toYearMonths(
  answers: MonthAnswer<ListItem>[],
  series: ListItem[],
  year: number
): YearMonth[] {
  const long = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" });
  const short = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
  return answers.map((answer, index): YearMonth => {
    const date = new Date(Date.UTC(year, index, 1));
    // The series list is the twenty most voted of the year, most voted first.
    const topSeries = series.find((item) => monthOf(item, year) === index);
    return {
      index,
      name: long.format(date),
      short: short.format(date),
      movieCount: answer.total,
      films: answer.items.slice(0, MONTH_FILMS).map((item) => toTitle(item, "movie")),
      topSeries: topSeries ? toTitle(topSeries, "series") : null,
    };
  });
}

/**
 * Who to ask about for the cross cut, at most `MAX_CROSS`. A country: the
 * original languages of its pool, most frequent first (free: the films are
 * already loaded). A language: its curated home countries (film lists do not
 * carry a country, so they cannot be read off the pool).
 */
function crossCandidates(scope: Scope, pool: ListItem[]): string[] {
  if (scope.type === "language") return [...(LANGUAGE_HOMES[scope.code] ?? [])].slice(0, MAX_CROSS);
  const counts = new Map<string, number>();
  for (const item of pool) {
    const code = item.original_language;
    // "xx" is TMDB's "no spoken language".
    if (code && code !== "xx") counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, MAX_CROSS)
    .map(([code]) => code);
}

async function crossRow(scope: Scope, year: number, code: string): Promise<ScopeCrossRow> {
  // The scope's own query, narrowed by the other dimension: an exact count and its top film.
  const list = await discover(
    "movie",
    scopeFilmQuery(
      scope,
      year,
      scope.type === "country" ? { with_original_language: code } : { with_origin_country: code }
    )
  );
  const other = scopeByCode(scope.type === "country" ? "language" : "country", code);
  const top = list.results[0];
  return {
    code,
    name: other?.name ?? (scope.type === "country" ? languageName(code, LANGUAGE_NAMES) : code),
    href:
      other && crossRowHasLink(list.total_results, other, SCOPE_COUNTS[year])
        ? scopePath(other, year)
        : null,
    filmCount: list.total_results,
    top: top ? toTitle(top, "movie") : null,
  };
}

/**
 * The year before and the year after, each only when the scope has a page for
 * it. A direct neighbour with no page is left out; nothing looks further.
 * Two calls at most, each the neighbouring page's own first call.
 */
async function getNeighbours(scope: Scope, year: number): Promise<ScopeYearData["neighbours"]> {
  const { earlier, later } = neighbourYears(year);
  const [earlierCount, laterCount] = await Promise.all([
    earlier === null ? null : getScopeFilmCount(scope, earlier),
    later === null ? null : getScopeFilmCount(scope, later),
  ]);
  return {
    earlier: yearHasPage(earlierCount) ? earlier : null,
    later: yearHasPage(laterCount) ? later : null,
  };
}

/**
 * Everything the page shows, or null when TMDB did not answer the first call.
 * At most `MAX_CALLS` cold calls. A scope with fewer than `SCOPE_MIN_FILMS`
 * films is the caller's 404: check `getScopeFilmCount` first.
 */
export const getScopeYear = cache(
  async (scope: Scope, year: number): Promise<ScopeYearData | null> => {
    const lead = await getScopeLead(scope, year);
    if (!lead) return null;
    const topVotes = lead.results[0]?.vote_count ?? 0;
    const floor = scopeScoreFloor(topVotes);

    const [byGross, byScore, seriesList, monthAnswers, neighbours] = await Promise.all([
      discover("movie", scopeFilmQuery(scope, year, { sort_by: "revenue.desc" })),
      discover(
        "movie",
        scopeFilmQuery(scope, year, {
          sort_by: "vote_average.desc",
          "vote_count.gte": String(floor),
        })
      ),
      discover(
        "tv",
        seriesQuery({
          first_air_date_year: String(year),
          [scope.type === "country" ? "with_origin_country" : "with_original_language"]: scope.code,
          sort_by: "vote_count.desc",
        })
      ),
      getScopeMonths(scope, year),
      getNeighbours(scope, year),
    ]);

    // Every film already loaded: the ranked lists and the twenty most voted of each month.
    const pool = dedupe([
      ...lead.results,
      ...byGross.results,
      ...byScore.results,
      ...monthAnswers.flatMap((answer) => answer.items),
    ]);
    const candidates = crossCandidates(scope, pool);
    // Whatever the cross cut leaves of its shared eight goes to grosses, three to five.
    const grossCalls = Math.min(MAX_GROSS, CROSS_AND_GROSS_CALLS - candidates.length);
    // A country's films need no vote to be counted, and a big gross on an entry
    // nobody has rated is the junk the box office audit found.
    const grossCandidates = byGross.results
      .filter((item) => isCredibleGross(item) && (item.vote_count ?? 0) > 0)
      .slice(0, grossCalls);

    const [cross, revenues] = await Promise.all([
      Promise.all(candidates.map((code) => crossRow(scope, year, code))),
      Promise.all(grossCandidates.map((item) => filmRevenue(item.id))),
    ]);

    const gross: ScopeGross[] = grossCandidates
      .map((item, index) => ({ ...toTitle(item, "movie"), revenue: revenues[index] ?? 0 }))
      .filter((row) => row.revenue > 0)
      .sort((a, b) => b.revenue - a.revenue);

    return {
      scope,
      year,
      filmCount: lead.total_results,
      stills: lead.results
        .map((item) => item.backdrop_path)
        .filter((path): path is string => Boolean(path))
        .slice(0, HERO_STILLS),
      mostVoted: lead.results.slice(0, TOP_ROWS).map((item) => toTitle(item, "movie")),
      best: {
        floor,
        films: byScore.results.slice(0, TOP_ROWS).map((item) => toTitle(item, "movie")),
      },
      gross,
      series: {
        count: seriesList.total_results,
        titles: seriesList.results.slice(0, SERIES_ROWS).map((item) => toTitle(item, "series")),
      },
      months: toYearMonths(monthAnswers, seriesList.results, year),
      sample: { size: pool.length, whole: pool.length >= lead.total_results },
      genres: buildGenres(pool).rows,
      cross: cross.filter((row) => row.filmCount > 0).sort((a, b) => b.filmCount - a.filmCount),
      neighbours,
    };
  }
);
