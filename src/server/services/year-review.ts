import "server-only";

import { cache } from "react";
import { VOTE_FLOORS } from "@/components/features/year-review/definitions";
import {
  discover,
  discoverFilms,
  discoverHomeReleases,
  discoverSeries,
  getBoxOffice,
  getGenreMix,
  getMakeup,
  getPeople,
  getPopularFilms,
  getStreamers,
  getWeekdays,
  toTitle,
  todayIso,
  type BoxOfficeData,
  type MakeupData,
  type PeopleData,
  type StreamerRow,
  type WeekdayData,
  type YearTitle,
} from "@/server/services/year-metrics";

/**
 * SPIKE: a year in film and TV, aggregated from TMDB discover, split by lens.
 *
 * `/year/[year]` (the hub) needs a headline number from every lens, so it loads
 * all of them: about 225 calls cold. A lens page loads only its own part. Cold
 * calls per lens, before anything is shared (every response is cached for a
 * day, and a part already loaded by another lens costs nothing):
 *
 *   box-office  10 popular + 100 details + 2 revenue pages + up to 25 details
 *   best        2 + 10 popular (to find the ten biggest genres) + 10 per genre
 *   countries   47 (one per country)
 *   people      10 popular + 60 details with credits
 *   streaming   6 (one per service)
 *   calendar    24 (film and series per month) + 10 popular + 1 upcoming
 *   genres      10 popular + 100 details
 *
 * A production version adds what only this site has: most-watchlisted,
 * most-rated and best-reviewed titles from our own Postgres + ClickHouse.
 *
 * Every count and every ranked list uses ONE definition of a film (a released
 * feature) and one of a series (a scripted series or miniseries that has
 * aired): see definitions.ts and `discoverFilms` / `discoverSeries` in
 * year-metrics.ts. A count is a count of TMDB entries, and the pages say so.
 * A COUNTRY'S count is the one exception: it is the country's own cinema
 * releases (`discoverHomeReleases`), the only count under which countries line
 * up roughly as their real output does. It is still TMDB's record, not a
 * national tally, and the countries lens says so beside the numbers.
 */

export type { YearTitle } from "@/server/services/year-metrics";

/** Vote floors for the scored lists, stated on the page. Chosen in definitions.ts. */
export { VOTE_FLOORS };

const MONTH_FILMS = 6;
const COUNTRY_FILMS = 5;
const BEST_ROWS = 20;
const BEST_GENRES = 10;
const GENRE_PICKS = 3;
const UPCOMING_ROWS = 20;

export interface YearMonth {
  index: number;
  name: string;
  short: string;
  /** Films (definitions.ts) with a primary release date in the month, up to today. */
  movieCount: number;
  /** Top films of the month: most TMDB votes first (TMDB popularity while the month runs). */
  films: YearTitle[];
  topSeries: YearTitle | null;
}

export interface YearCountry {
  code: string;
  name: string;
  /**
   * Feature films from the country that TMDB lists with a cinema release in
   * that same country dated in the year (up to today in a running year). No
   * vote floor. TMDB's record, not a national tally (definitions.ts).
   */
  filmCount: number;
  /** The five of those films with the most TMDB votes, most first. */
  films: YearTitle[];
}

export interface BestData {
  films: YearTitle[];
  series: YearTitle[];
  /** The ten biggest genres, each with its best-scored films, best first. */
  byGenre: { id: number; name: string; films: YearTitle[] }[];
}

export interface CountriesData {
  /** Highest `filmCount` first. Countries with no film are left out. */
  countries: YearCountry[];
}

export interface CalendarData {
  months: YearMonth[];
  totalFilms: number;
  weekdays: WeekdayData;
  upcoming: YearTitle[];
}

export interface StreamingData {
  streamers: StreamerRow[];
}

export interface YearHub {
  year: number;
  totals: { movies: number; series: number };
  /** Backdrops (no title text baked in) shown through the hero numerals. */
  heroStills: string[];
  boxOffice: BoxOfficeData;
  best: BestData;
  countries: CountriesData;
  people: PeopleData;
  streaming: StreamingData;
  calendar: CalendarData;
  genres: MakeupData;
}

/**
 * The countries the review covers: sixteen of the larger film industries,
 * then the rest by region. The page ranks them by `filmCount`; this order only
 * breaks ties. One cached discover call each. Every code here must exist in public/data/world-ind.json (the
 * globe's map); world-ind.test.ts checks the same list.
 */
const COUNTRIES = [
  // the original sixteen
  "US",
  "IN",
  "JP",
  "KR",
  "GB",
  "FR",
  "CN",
  "ES",
  "DE",
  "IT",
  "BR",
  "MX",
  "TH",
  "ID",
  "PH",
  "NG",
  // Americas and Oceania
  "CA",
  "AR",
  "CO",
  "CL",
  "AU",
  "NZ",
  // Europe
  "RU",
  "SE",
  "DK",
  "NO",
  "FI",
  "NL",
  "BE",
  "PL",
  "PT",
  "GR",
  "IE",
  // Middle East and Africa
  "TR",
  "IR",
  "EG",
  "SA",
  "AE",
  "IL",
  "ZA",
  "KE",
  // Asia
  "HK",
  "TW",
  "VN",
  "MY",
  "BD",
  "PK",
];

/** Intl's formal names that are too long for a list row. */
const SHORT_NAMES: Record<string, string> = { HK: "Hong Kong" };

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/* ───────────── Parts ───────────── */

/** Twelve months: film count, top six films and the top series. 24 calls. */
const getMonths = cache(async (year: number): Promise<YearMonth[]> => {
  const y = String(year);
  const today = todayIso();
  const monthName = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" });
  const monthShort = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
  return Promise.all(
    Array.from({ length: 12 }, async (_, index): Promise<YearMonth> => {
      const lastDay = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
      const from = `${y}-${pad(index + 1)}-01`;
      const to = `${y}-${pad(index + 1)}-${pad(lastDay)}`;
      const date = new Date(Date.UTC(year, index, 1));
      const name = monthName.format(date);
      const short = monthShort.format(date);
      // A month that has not started has nothing released in it yet.
      if (from > today) {
        return { index, name, short, movieCount: 0, films: [], topSeries: null };
      }
      // A finished month is ordered by TMDB votes; an unfinished one by TMDB popularity.
      const sort = to < today ? "vote_count.desc" : "popularity.desc";
      const [movies, series] = await Promise.all([
        discoverFilms({
          "primary_release_date.gte": from,
          "primary_release_date.lte": to,
          sort_by: sort,
        }),
        discoverSeries({
          "first_air_date.gte": from,
          "first_air_date.lte": to,
          sort_by: sort,
        }),
      ]);
      return {
        index,
        name,
        short,
        movieCount: movies.total_results,
        films: movies.results.slice(0, MONTH_FILMS).map((item) => toTitle(item, "movie")),
        topSeries: series.results[0] ? toTitle(series.results[0], "series") : null,
      };
    })
  );
});

/** Series (definitions.ts) that first aired in the year, up to today. 1 call. */
const getSeriesTotal = cache(async (year: number): Promise<number> => {
  const list = await discoverSeries({
    first_air_date_year: String(year),
    sort_by: "popularity.desc",
  });
  return list.total_results;
});

/**
 * Films still to open this year, highest TMDB popularity first. 1 call, none
 * once the year is over. Not limited to feature length: TMDB often lists no
 * runtime before a film opens. Nothing counts these.
 */
const getUpcoming = cache(async (year: number): Promise<YearTitle[]> => {
  const y = String(year);
  const today = todayIso();
  if (!today.startsWith(y)) return [];
  const list = await discover("movie", {
    "primary_release_date.gte": today,
    "primary_release_date.lte": `${y}-12-31`,
    sort_by: "popularity.desc",
  });
  return list.results.slice(0, UPCOMING_ROWS).map((item) => toTitle(item, "movie"));
});

/* ───────────── Lenses ───────────── */

export { getBoxOffice, getPeople };

export const getBest = cache(async (year: number): Promise<BestData> => {
  const y = String(year);
  const [films, series, mix] = await Promise.all([
    discoverFilms({
      primary_release_year: y,
      sort_by: "vote_average.desc",
      "vote_count.gte": String(VOTE_FLOORS.film),
    }),
    discoverSeries({
      first_air_date_year: y,
      sort_by: "vote_average.desc",
      "vote_count.gte": String(VOTE_FLOORS.series),
    }),
    getGenreMix(year),
  ]);
  const byGenre = await Promise.all(
    mix.rows.slice(0, BEST_GENRES).map(async (genre) => {
      const list = await discoverFilms({
        primary_release_year: y,
        with_genres: String(genre.id),
        sort_by: "vote_average.desc",
        "vote_count.gte": String(VOTE_FLOORS.genre),
      });
      return {
        id: genre.id,
        name: genre.name,
        films: list.results.slice(0, GENRE_PICKS).map((item) => toTitle(item, "movie")),
      };
    })
  );
  return {
    films: films.results.slice(0, BEST_ROWS).map((item) => toTitle(item, "movie")),
    series: series.results.slice(0, BEST_ROWS).map((item) => toTitle(item, "series")),
    byGenre: byGenre.filter((genre) => genre.films.length > 0),
  };
});

export const getCountries = cache(async (year: number): Promise<CountriesData> => {
  const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
  const rows = await Promise.all(
    COUNTRIES.map(async (code): Promise<YearCountry> => {
      // One call gives both: the count, and the twenty most voted of the counted films.
      const list = await discoverHomeReleases(year, code);
      return {
        code,
        name: SHORT_NAMES[code] ?? regionNames.of(code) ?? code,
        filmCount: list.total_results,
        films: list.results.slice(0, COUNTRY_FILMS).map((item) => toTitle(item, "movie")),
      };
    })
  );
  // `sort` is stable, so equal counts keep the order of `COUNTRIES`.
  const countries = rows
    .filter((row) => row.filmCount > 0 && row.films.length > 0)
    .sort((a, b) => b.filmCount - a.filmCount);
  return { countries };
});

export const getStreaming = cache(async (year: number): Promise<StreamingData> => {
  return { streamers: await getStreamers(year) };
});

export const getCalendar = cache(async (year: number): Promise<CalendarData> => {
  const [months, weekdays, upcoming] = await Promise.all([
    getMonths(year),
    getWeekdays(year),
    getUpcoming(year),
  ]);
  return {
    months,
    // The sum of the months. (Unfiltered, TMDB caps one discover total at 20,000.)
    totalFilms: months.reduce((sum, month) => sum + month.movieCount, 0),
    weekdays,
    upcoming,
  };
});

export const getGenres = getMakeup;

/** Everything, for the hub's seven cards and its hero. */
export const getYearHub = cache(async (year: number): Promise<YearHub> => {
  const [popular, series, boxOffice, best, countries, people, streaming, calendar, genres] =
    await Promise.all([
      getPopularFilms(year),
      getSeriesTotal(year),
      getBoxOffice(year),
      getBest(year),
      getCountries(year),
      getPeople(year),
      getStreaming(year),
      getCalendar(year),
      getGenres(year),
    ]);
  return {
    year,
    totals: { movies: calendar.totalFilms, series },
    heroStills: popular
      .map((item) => item.backdrop_path)
      .filter((path): path is string => Boolean(path))
      .slice(0, 8),
    boxOffice,
    best,
    countries,
    people,
    streaming,
    calendar,
    genres,
  };
});
