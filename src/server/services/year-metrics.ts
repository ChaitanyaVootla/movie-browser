import "server-only";

import pLimit from "p-limit";
import { cache } from "react";
import { z } from "zod";
import {
  EXCLUDED_FILM_GENRES,
  EXCLUDED_FILM_KEYWORDS,
  FEATURE_MINUTES,
  HOME_RELEASE_TYPES,
  MIN_VOTES,
  SERIES_TYPES,
} from "@/components/features/year-review/definitions";
import { MOVIE_GENRES } from "@/lib/constants";
import { getMediaPath } from "@/lib/utils";
import { fetchFromTMDB } from "@/server/services/tmdb";

/**
 * SPIKE: TMDB primitives and the sample-based parts of the year in review.
 *
 * Everything here is derived from small, named samples (the 60/100/200 most
 * popular films of the year, the 25 top grossers), never the whole year, and
 * each page says so under its heading.
 *
 * WHAT IS COUNTED. A "film" is a released feature (60 minutes or more, at
 * least one TMDB vote, not a TV movie, stand-up special or concert film, not
 * dated after today) and a "series" is a scripted series or miniseries that has
 * first aired and has a vote (definitions.ts, with the measurements behind
 * both). Every film query goes through `discoverFilms` and every series query
 * through `discoverSeries`, which add those filters; that covers the counts AND
 * the pools the samples are drawn from. A COUNTRY'S count is the one exception,
 * with its own definition and its own helper, `discoverHomeReleases` (the
 * country's own cinema releases; definitions.ts says why). Call bare `discover`
 * only for the films still to open, which are listed and never counted. "Popular" always means
 * TMDB's popularity score, which follows activity on TMDB today, and "most
 * voted" means TMDB vote count. Neither is an audience figure, and no page may
 * call either "most watched".
 *
 * Every part is wrapped in React `cache`, so a lens page, its metadata and the
 * hub share one computation per request, and every TMDB response is cached for
 * a day by `fetchFromTMDB`. Cold cost of each part (calls):
 *   getPopularFilms 10, credit details 60, plain details 40, getGrossers 2,
 *   getBoxOffice up to 25 more (grossers outside the popular 100), getStreamers 6.
 */

export const DAY_SECONDS = 86_400;
const POPULAR_PAGES = 10;
const DETAIL_SAMPLE = 100;
const CREDITS_SAMPLE = 60;
const TOP_BILLED = 8;
const BOX_OFFICE_ROWS = 25;
const PEOPLE_ROWS = 20;
const STREAMER_SERIES = 8;
const GENRE_FILMS = 3;
const FILM_FILTER: Record<string, string> = {
  "with_runtime.gte": String(FEATURE_MINUTES),
  "vote_count.gte": String(MIN_VOTES),
  without_genres: EXCLUDED_FILM_GENRES.join(","),
  without_keywords: EXCLUDED_FILM_KEYWORDS.join(","),
};
const SERIES_FILTER: Record<string, string> = {
  with_type: SERIES_TYPES.join("|"),
  "vote_count.gte": String(MIN_VOTES),
};
/** A film that opened last week has not earned its gross yet. */
const SETTLE_DAYS = 21;
/**
 * TMDB money figures are user-entered. Tiny budgets are placeholders, and a
 * gross under $1M next to a real budget is a token cinema run for a streaming
 * film, not a flop.
 */
const MIN_BUDGET = 1_000_000;
const MIN_REVENUE = 1_000_000;

/**
 * TMDB gross records that Box Office Mojo contradicts by ten times or more,
 * found by checking each year's top 30 by hand (2 Dec 2026; the other 89 agreed
 * with Box Office Mojo to within 10%, most to the dollar). Such a record is
 * left out of the box office list, and the page says how many were. Add an
 * entry only with the figure from both sides.
 */
const DISPUTED_GROSS: ReadonlyMap<number, string> = new Map([
  [495278, "Limonov: The Ballad (2024). TMDB lists $377.5M; Box Office Mojo lists $0.38M."],
]);

const NETWORKS = [
  { id: 213, name: "Netflix" },
  { id: 1024, name: "Prime Video" },
  { id: 2739, name: "Disney+" },
  { id: 2552, name: "Apple TV+" },
  { id: 49, name: "HBO" },
  { id: 453, name: "Hulu" },
];

const WEEKDAYS = [
  { name: "Monday", short: "Mon", utcDay: 1 },
  { name: "Tuesday", short: "Tue", utcDay: 2 },
  { name: "Wednesday", short: "Wed", utcDay: 3 },
  { name: "Thursday", short: "Thu", utcDay: 4 },
  { name: "Friday", short: "Fri", utcDay: 5 },
  { name: "Saturday", short: "Sat", utcDay: 6 },
  { name: "Sunday", short: "Sun", utcDay: 0 },
];

/** TMDB codes that Intl either does not know or names less usefully. */
const LANGUAGE_OVERRIDES: Record<string, string> = {
  cn: "Cantonese",
  zh: "Mandarin",
  xx: "No spoken language",
};

/**
 * One limiter for every year-in-review TMDB call, across lenses and requests.
 * Only the two leaf fetchers below (`discover`, `movieDetail`) use it, so no
 * limited task ever waits on another limited task and it cannot deadlock.
 */
const limit = pLimit(6);

const listItemSchema = z.object({
  id: z.number(),
  title: z.string().optional(),
  name: z.string().optional(),
  poster_path: z.string().nullable().optional(),
  backdrop_path: z.string().nullable().optional(),
  vote_average: z.number().optional(),
  vote_count: z.number().optional(),
  release_date: z.string().optional(),
  first_air_date: z.string().optional(),
  genre_ids: z.array(z.number()).optional(),
  original_language: z.string().optional(),
});

const listSchema = z.object({
  total_results: z.number(),
  results: z.array(listItemSchema),
});

const castSchema = z.object({
  id: z.number(),
  name: z.string(),
  profile_path: z.string().nullable().optional(),
  order: z.number().optional(),
});

const crewSchema = z.object({
  id: z.number(),
  name: z.string(),
  profile_path: z.string().nullable().optional(),
  job: z.string().optional(),
});

const detailSchema = z.object({
  id: z.number(),
  budget: z.number().optional(),
  revenue: z.number().optional(),
  runtime: z.number().nullable().optional(),
  belongs_to_collection: z.object({ id: z.number(), name: z.string() }).nullable().optional(),
  credits: z.object({ cast: z.array(castSchema), crew: z.array(crewSchema).optional() }).optional(),
});

export type ListItem = z.infer<typeof listItemSchema>;
export type List = z.infer<typeof listSchema>;
type Detail = z.infer<typeof detailSchema>;

export interface YearTitle {
  id: number;
  mediaType: "movie" | "series";
  title: string;
  href: string;
  posterPath: string | null;
  /** A 16:9 still, for the large lead card of a ranked list. */
  backdropPath: string | null;
  /** TMDB score, or null under 50 votes. */
  score: number | null;
  votes: number;
  date: string | null;
}

/** The fields the small list components need. Every YearTitle is one. */
export type MetricTitle = Pick<YearTitle, "id" | "title" | "href" | "posterPath">;

export interface ReturnRow extends MetricTitle {
  budget: number;
  revenue: number;
  /** revenue / budget */
  multiple: number;
}

export interface RuntimeTitle extends MetricTitle {
  minutes: number;
}

export interface BoxOfficeRow extends YearTitle {
  revenue: number;
  /** Null when TMDB lists no budget, or only a placeholder. */
  budget: number | null;
  /** revenue / budget, when there is a budget. */
  multiple: number | null;
}

export interface ReturnsData {
  sample: number;
  best: ReturnRow[];
  worst: ReturnRow[];
}

export interface BoxOfficeData {
  rows: BoxOfficeRow[];
  /** Records ranked above the last row that were left out (see `isCredibleGross`). */
  excluded: number;
  /** Combined gross of `rows`. */
  total: number;
  /** Share of `total` taken by the first five rows, 0 to 1. */
  topFiveShare: number;
  returns: ReturnsData;
}

export interface PersonRow {
  id: number;
  name: string;
  href: string;
  profilePath: string | null;
  films: YearTitle[];
}

export interface PeopleData {
  /** Films in the sample that list a cast. */
  sample: number;
  actors: PersonRow[];
  directors: PersonRow[];
}

export interface GenreRow {
  id: number;
  name: string;
  count: number;
  /** The most popular films of the genre, most popular first. */
  films: YearTitle[];
}

export interface FranchiseData {
  sample: number;
  inSeries: number;
  standalone: number;
  topInSeries: MetricTitle[];
  topStandalone: MetricTitle[];
}

export interface LanguageData {
  sample: number;
  nonEnglish: number;
  distinct: number;
  rows: { code: string; name: string; count: number }[];
}

export interface RuntimeData {
  sample: number;
  averageMinutes: number;
  longest: RuntimeTitle | null;
  shortest: RuntimeTitle | null;
}

export interface WeekdayData {
  sample: number;
  rows: { name: string; short: string; count: number }[];
}

export interface MakeupData {
  genres: { sample: number; rows: GenreRow[] };
  languages: LanguageData;
  runtimes: RuntimeData;
  franchises: FranchiseData;
}

export interface StreamerRow {
  id: number;
  name: string;
  seriesCount: number;
  /** Its most popular new series, most popular first. */
  series: YearTitle[];
}

const EMPTY_RETURNS: ReturnsData = { sample: 0, best: [], worst: [] };
const EMPTY_RUNTIMES: RuntimeData = {
  sample: 0,
  averageMinutes: 0,
  longest: null,
  shortest: null,
};
const EMPTY_WEEKDAYS: WeekdayData = { sample: 0, rows: [] };
const EMPTY_LIST: List = { total_results: 0, results: [] };
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/* ───────────── TMDB leaves ───────────── */

/**
 * One discover page, or null when TMDB or the shape of its answer fails. For a
 * caller that must tell "TMDB has nothing" (an empty list) from "TMDB did not
 * answer" (null): the country and language pages 404 on the first and throw on
 * the second, so an outage is never cached as a missing page.
 */
export function discoverOrNull(
  kind: "movie" | "tv",
  params: Record<string, string>
): Promise<List | null> {
  return limit(async () => {
    try {
      const raw = await fetchFromTMDB<unknown>(`/discover/${kind}`, {
        params: { include_adult: "false", ...params },
        cacheNamespace: "discover",
        cacheTTL: DAY_SECONDS,
      });
      return listSchema.parse(raw);
    } catch {
      return null;
    }
  });
}

/** One discover page. A failure degrades to an empty list. */
export async function discover(
  kind: "movie" | "tv",
  params: Record<string, string>
): Promise<List> {
  return (await discoverOrNull(kind, params)) ?? EMPTY_LIST;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Nothing dated after today: a title that is not out yet is not counted. A
 * range that ends later is cut at today, and a whole-year query for the year
 * still running gets today as its end. Finished years and finished months are
 * left alone, so their cache keys do not change from day to day.
 */
function notAfterToday(
  params: Record<string, string>,
  yearKey: string,
  endKey: string
): Record<string, string> {
  const today = todayIso();
  const end = params[endKey];
  if (end !== undefined) return end > today ? { ...params, [endKey]: today } : params;
  const year = params[yearKey];
  if (year !== undefined && today.startsWith(`${year}-`)) return { ...params, [endKey]: today };
  return params;
}

/**
 * Discover parameters for films of the year, by the one definition of a film
 * (definitions.ts). A caller's own vote floor replaces the minimum of one.
 */
export function filmQuery(params: Record<string, string>): Record<string, string> {
  return notAfterToday(
    { ...FILM_FILTER, ...params },
    "primary_release_year",
    "primary_release_date.lte"
  );
}

/** One page of films of the year (`filmQuery`). */
export function discoverFilms(params: Record<string, string>): Promise<List> {
  return discover("movie", filmQuery(params));
}

/**
 * One page of a country's own cinema releases of the year, most TMDB votes
 * first: feature films that list the country as an origin AND have a theatrical
 * release dated in the year in that same country. Its `total_results` is the
 * country's count (definitions.ts). Two differences from `discoverFilms`, both
 * on purpose: this is the only query where TMDB's release type works (discover
 * ignores it without a `region`), and there is no vote floor, so the count does
 * not follow how many TMDB users a country has. The film must be a film of the
 * year twice over: its primary release date is in the year (as everywhere else
 * in the review) AND its cinema release in the country is dated in the year
 * (`release_date`, which discover reads per `region`), up to today in a year
 * still running. Without the first condition every re-release counts: Fight
 * Club was the most voted "2026 film from the United States" and Pan's
 * Labyrinth Mexico's. The cost: a film that premiered at a festival one year
 * and reached cinemas at home the next is counted in neither.
 *
 * `params` narrows or re-sorts the same set (another `sort_by`, a vote floor, a
 * language); it must not widen it. The default order and key order are what
 * the countries lens sends, so a country page reuses that cached answer.
 */
export function homeReleaseQuery(
  year: number,
  country: string,
  params: Record<string, string> = {}
): Record<string, string> {
  const today = todayIso();
  const end = `${year}-12-31`;
  return {
    primary_release_year: String(year),
    region: country,
    with_origin_country: country,
    with_release_type: HOME_RELEASE_TYPES.join("|"),
    "release_date.gte": `${year}-01-01`,
    "release_date.lte": end > today ? today : end,
    "with_runtime.gte": String(FEATURE_MINUTES),
    without_genres: EXCLUDED_FILM_GENRES.join(","),
    without_keywords: EXCLUDED_FILM_KEYWORDS.join(","),
    sort_by: "vote_count.desc",
    ...params,
  };
}

/** One page of a country's own cinema releases of the year (`homeReleaseQuery`). */
export function discoverHomeReleases(year: number, country: string): Promise<List> {
  return discover("movie", homeReleaseQuery(year, country));
}

/**
 * Discover parameters for series of the year, by the one definition of a
 * series (definitions.ts). A caller's own vote floor replaces the minimum of one.
 */
export function seriesQuery(params: Record<string, string>): Record<string, string> {
  return notAfterToday(
    { ...SERIES_FILTER, ...params },
    "first_air_date_year",
    "first_air_date.lte"
  );
}

/** One page of series of the year (`seriesQuery`). */
export function discoverSeries(params: Record<string, string>): Promise<List> {
  return discover("tv", seriesQuery(params));
}

/** A film's reported worldwide gross, or 0 when TMDB lists none or does not answer. One call. */
export async function filmRevenue(id: number): Promise<number> {
  return (await movieDetail(id, false))?.revenue ?? 0;
}

function movieDetail(id: number, withCredits: boolean): Promise<Detail | null> {
  return limit(async () => {
    try {
      const raw = await fetchFromTMDB<unknown>(`/movie/${id}`, {
        ...(withCredits ? { params: { append_to_response: "credits" } } : {}),
        cacheNamespace: "movie",
        cacheTTL: DAY_SECONDS,
      });
      return detailSchema.parse(raw);
    } catch {
      return null;
    }
  });
}

export function toTitle(item: ListItem, mediaType: "movie" | "series"): YearTitle {
  const title = item.title ?? item.name ?? "Untitled";
  const votes = item.vote_count ?? 0;
  return {
    id: item.id,
    mediaType,
    title,
    href: getMediaPath(mediaType, item.id, title),
    posterPath: item.poster_path ?? null,
    backdropPath: item.backdrop_path ?? null,
    score: votes >= 50 ? (item.vote_average ?? null) : null,
    votes,
    date: item.release_date ?? item.first_air_date ?? null,
  };
}

export function dedupe(items: ListItem[]): ListItem[] {
  const seen = new Set<number>();
  const unique: ListItem[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    unique.push(item);
  }
  return unique;
}

/* ───────────── Shared samples ───────────── */

/** The ~200 films of the year with the highest TMDB popularity, highest first. 10 calls. */
export const getPopularFilms = cache(async (year: number): Promise<ListItem[]> => {
  const pages = await Promise.all(
    Array.from({ length: POPULAR_PAGES }, (_, index) =>
      discoverFilms({
        primary_release_year: String(year),
        sort_by: "popularity.desc",
        page: String(index + 1),
      })
    )
  );
  // Popularity moves between page fetches, so a film can show up on two pages.
  return dedupe(pages.flatMap((page) => page.results));
});

async function detailMap(items: ListItem[], withCredits: boolean): Promise<Map<number, Detail>> {
  const resolved = await Promise.all(
    items.map(async (item) => [item.id, await movieDetail(item.id, withCredits)] as const)
  );
  const details = new Map<number, Detail>();
  for (const [id, detail] of resolved) {
    if (detail) details.set(id, detail);
  }
  return details;
}

/** Details with cast and crew for the 60 most popular films. 60 calls. */
const getCreditDetails = cache(async (year: number) => {
  const popular = await getPopularFilms(year);
  return detailMap(popular.slice(0, CREDITS_SAMPLE), true);
});

/** Details without credits for the films ranked 61 to 100 by popularity. 40 calls. */
const getPlainDetails = cache(async (year: number) => {
  const popular = await getPopularFilms(year);
  return detailMap(popular.slice(CREDITS_SAMPLE, DETAIL_SAMPLE), false);
});

async function getTopDetails(year: number): Promise<Map<number, Detail>> {
  const [credit, plain] = await Promise.all([getCreditDetails(year), getPlainDetails(year)]);
  return new Map([...credit, ...plain]);
}

/** The year's films ordered by reported gross. 2 calls. */
const getGrossers = cache(async (year: number): Promise<ListItem[]> => {
  const pages = await Promise.all(
    [1, 2].map((page) =>
      discoverFilms({
        primary_release_year: String(year),
        sort_by: "revenue.desc",
        page: String(page),
      })
    )
  );
  return dedupe(pages.flatMap((page) => page.results));
});

/**
 * False for a gross that Box Office Mojo contradicts. (The other junk seen in
 * these lists, nine-figure grosses on entries with no votes at all, is already
 * out: a film needs a vote to be counted.)
 */
export function isCredibleGross(item: ListItem): boolean {
  return !DISPUTED_GROSS.has(item.id);
}

/* ───────────── Builders ───────────── */

export function languageName(code: string, names: Intl.DisplayNames): string {
  const override = LANGUAGE_OVERRIDES[code];
  if (override) return override;
  try {
    return names.of(code) ?? code.toUpperCase();
  } catch {
    // Intl throws on codes that are not well-formed language tags.
    return code.toUpperCase();
  }
}

function buildReturns(
  candidates: ListItem[],
  details: Map<number, Detail>,
  settledBefore: string
): ReturnsData {
  const rows: ReturnRow[] = [];
  for (const item of candidates) {
    const detail = details.get(item.id);
    const budget = detail?.budget ?? 0;
    const revenue = detail?.revenue ?? 0;
    const date = item.release_date ?? "";
    if (budget < MIN_BUDGET || revenue < MIN_REVENUE) continue;
    if (!ISO_DATE.test(date) || date > settledBefore) continue;
    rows.push({ ...toTitle(item, "movie"), budget, revenue, multiple: revenue / budget });
  }
  rows.sort((a, b) => b.multiple - a.multiple);
  // Too few films to call anything a hit or a miss.
  if (rows.length < 4) return EMPTY_RETURNS;
  const best = rows.slice(0, Math.min(5, Math.ceil(rows.length / 2)));
  const worst = rows.slice(best.length).slice(-5).reverse();
  return { sample: rows.length, best, worst };
}

function buildFranchises(top: ListItem[], details: Map<number, Detail>): FranchiseData {
  const inSeries: MetricTitle[] = [];
  const standalone: MetricTitle[] = [];
  for (const item of top) {
    const detail = details.get(item.id);
    if (!detail) continue;
    (detail.belongs_to_collection ? inSeries : standalone).push(toTitle(item, "movie"));
  }
  return {
    sample: inSeries.length + standalone.length,
    inSeries: inSeries.length,
    standalone: standalone.length,
    topInSeries: inSeries.slice(0, 3),
    topStandalone: standalone.slice(0, 3),
  };
}

function buildLanguages(top: ListItem[]): LanguageData {
  const names = new Intl.DisplayNames(["en"], { type: "language" });
  const counts = new Map<string, number>();
  for (const item of top) {
    const code = item.original_language;
    if (code) counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  const sample = [...counts.values()].reduce((sum, count) => sum + count, 0);
  const rows = [...counts.entries()]
    .map(([code, count]) => ({ code, name: languageName(code, names), count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return {
    sample,
    nonEnglish: sample - (counts.get("en") ?? 0),
    distinct: rows.length,
    rows: rows.slice(0, 10),
  };
}

function buildRuntimes(top: ListItem[], details: Map<number, Detail>): RuntimeData {
  const rows: RuntimeTitle[] = [];
  for (const item of top) {
    const minutes = details.get(item.id)?.runtime ?? 0;
    if (minutes >= FEATURE_MINUTES) rows.push({ ...toTitle(item, "movie"), minutes });
  }
  if (rows.length < 2) return EMPTY_RUNTIMES;
  const sorted = [...rows].sort((a, b) => b.minutes - a.minutes);
  const total = rows.reduce((sum, row) => sum + row.minutes, 0);
  return {
    sample: rows.length,
    averageMinutes: Math.round(total / rows.length),
    longest: sorted[0] ?? null,
    shortest: sorted[sorted.length - 1] ?? null,
  };
}

export function buildGenres(popular: ListItem[]): MakeupData["genres"] {
  const rows = new Map<number, GenreRow>();
  for (const item of popular) {
    for (const id of item.genre_ids ?? []) {
      const name = MOVIE_GENRES[id];
      if (!name) continue;
      const row = rows.get(id) ?? { id, name, count: 0, films: [] };
      row.count += 1;
      if (row.films.length < GENRE_FILMS) row.films.push(toTitle(item, "movie"));
      rows.set(id, row);
    }
  }
  return {
    sample: popular.length,
    rows: [...rows.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
  };
}

interface Tally {
  id: number;
  name: string;
  profilePath: string | null;
  films: YearTitle[];
  /** Sum of billing positions (actors only). */
  billing: number;
  /** Popularity rank of the person's most popular film in the sample. */
  firstRank: number;
}

function addCredit(
  people: Map<number, Tally>,
  member: { id: number; name: string; profile_path?: string | null },
  film: YearTitle,
  rank: number,
  billing: number
): void {
  const tally = people.get(member.id) ?? {
    id: member.id,
    name: member.name,
    profilePath: member.profile_path ?? null,
    films: [],
    billing: 0,
    firstRank: rank,
  };
  tally.films.push(film);
  tally.billing += billing;
  people.set(member.id, tally);
}

function toPersonRow(person: Tally): PersonRow {
  return {
    id: person.id,
    name: person.name,
    href: getMediaPath("person", person.id, person.name),
    profilePath: person.profilePath,
    films: person.films,
  };
}

function buildPeople(sample: ListItem[], details: Map<number, Detail>): PeopleData {
  const actors = new Map<number, Tally>();
  const directors = new Map<number, Tally>();
  let filmsWithCast = 0;
  sample.forEach((item, rank) => {
    const credits = details.get(item.id)?.credits;
    if (!credits) return;
    const film = toTitle(item, "movie");

    if (credits.cast.length > 0) {
      filmsWithCast += 1;
      const topBilled = [...credits.cast]
        .sort((a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER))
        .slice(0, TOP_BILLED);
      // One film counts once per person, even when they are credited in two roles.
      const seen = new Set<number>();
      topBilled.forEach((member, position) => {
        if (seen.has(member.id)) return;
        seen.add(member.id);
        addCredit(actors, member, film, rank, position);
      });
    }

    const seenDirectors = new Set<number>();
    for (const member of credits.crew ?? []) {
      if (member.job !== "Director" || seenDirectors.has(member.id)) continue;
      seenDirectors.add(member.id);
      addCredit(directors, member, film, rank, 0);
    }
  });

  return {
    sample: filmsWithCast,
    actors: [...actors.values()]
      .filter((person) => person.films.length >= 2)
      // Ties go to whoever was billed higher on average, then by name so the order is stable.
      .sort(
        (a, b) =>
          b.films.length - a.films.length ||
          a.billing / a.films.length - b.billing / b.films.length ||
          a.name.localeCompare(b.name)
      )
      .slice(0, PEOPLE_ROWS)
      .map(toPersonRow),
    // Few directors release two films in a year, so ties fall back to the film's popularity.
    directors: [...directors.values()]
      .sort(
        (a, b) =>
          b.films.length - a.films.length ||
          a.firstRank - b.firstRank ||
          a.name.localeCompare(b.name)
      )
      .slice(0, PEOPLE_ROWS)
      .map(toPersonRow),
  };
}

function buildWeekdays(popular: ListItem[]): WeekdayData {
  const counts = new Array<number>(7).fill(0);
  let sample = 0;
  for (const item of popular) {
    const date = item.release_date ?? "";
    if (!ISO_DATE.test(date)) continue;
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();
    if (Number.isNaN(day)) continue;
    counts[day] = (counts[day] ?? 0) + 1;
    sample += 1;
  }
  if (sample === 0) return EMPTY_WEEKDAYS;
  return {
    sample,
    rows: WEEKDAYS.map((day) => ({
      name: day.name,
      short: day.short,
      count: counts[day.utcDay] ?? 0,
    })),
  };
}

/* ───────────── Parts, one per page need ───────────── */

/**
 * Top 25 by reported gross, with budget and return, plus hits and misses.
 * Cold: 10 + 100 + 2 + up to 25 calls; the first 110 are shared with the
 * people and genres lenses.
 */
export const getBoxOffice = cache(async (year: number): Promise<BoxOfficeData> => {
  const [popular, grossers, topDetails] = await Promise.all([
    getPopularFilms(year),
    getGrossers(year),
    getTopDetails(year),
  ]);
  const ranked: ListItem[] = [];
  let excluded = 0;
  for (const item of grossers) {
    if (ranked.length === BOX_OFFICE_ROWS) break;
    if (isCredibleGross(item)) ranked.push(item);
    else excluded += 1;
  }
  const outside = await detailMap(
    ranked.filter((item) => !topDetails.has(item.id)),
    false
  );
  const details = new Map([...topDetails, ...outside]);

  const rows: BoxOfficeRow[] = ranked
    .map((item) => {
      const detail = details.get(item.id);
      const revenue = detail?.revenue ?? 0;
      const reported = detail?.budget ?? 0;
      const budget = reported >= MIN_BUDGET ? reported : null;
      return {
        ...toTitle(item, "movie"),
        revenue,
        budget,
        multiple: budget ? revenue / budget : null,
      };
    })
    .filter((row) => row.revenue > 0)
    .sort((a, b) => b.revenue - a.revenue);

  const total = rows.reduce((sum, row) => sum + row.revenue, 0);
  const topFive = rows.slice(0, 5).reduce((sum, row) => sum + row.revenue, 0);

  const settledBefore = new Date(Date.now() - SETTLE_DAYS * DAY_SECONDS * 1000)
    .toISOString()
    .slice(0, 10);
  const rankedIds = new Set(ranked.map((item) => item.id));
  const top = popular.slice(0, DETAIL_SAMPLE);

  return {
    rows,
    excluded,
    total,
    topFiveShare: total > 0 ? topFive / total : 0,
    returns: buildReturns(
      [...ranked, ...top.filter((item) => !rankedIds.has(item.id))],
      details,
      settledBefore
    ),
  };
});

/** Busiest actors and directors among the 60 most popular films. Cold: 10 + 60 calls. */
export const getPeople = cache(async (year: number): Promise<PeopleData> => {
  const [popular, details] = await Promise.all([getPopularFilms(year), getCreditDetails(year)]);
  return buildPeople(popular.slice(0, CREDITS_SAMPLE), details);
});

/** Genre mix of the popular sample. Cold: 10 calls. */
export const getGenreMix = cache(async (year: number): Promise<MakeupData["genres"]> => {
  return buildGenres(await getPopularFilms(year));
});

/** Genres, languages, runtimes and franchises. Cold: 10 + 100 calls. */
export const getMakeup = cache(async (year: number): Promise<MakeupData> => {
  const [popular, details, genres] = await Promise.all([
    getPopularFilms(year),
    getTopDetails(year),
    getGenreMix(year),
  ]);
  const top = popular.slice(0, DETAIL_SAMPLE);
  return {
    genres,
    languages: buildLanguages(top),
    runtimes: buildRuntimes(top, details),
    franchises: buildFranchises(top, details),
  };
});

/** Opening weekday of the popular sample. Cold: 10 calls. */
export const getWeekdays = cache(async (year: number): Promise<WeekdayData> => {
  return buildWeekdays(await getPopularFilms(year));
});

/** New series per streaming service, with the eight highest in TMDB popularity. Cold: 6 calls. */
export const getStreamers = cache(async (year: number): Promise<StreamerRow[]> => {
  const rows = await Promise.all(
    NETWORKS.map(async (network): Promise<StreamerRow> => {
      const list = await discoverSeries({
        first_air_date_year: String(year),
        with_networks: String(network.id),
        sort_by: "popularity.desc",
      });
      return {
        id: network.id,
        name: network.name,
        seriesCount: list.total_results,
        series: list.results.slice(0, STREAMER_SERIES).map((item) => toTitle(item, "series")),
      };
    })
  );
  return rows.filter((row) => row.seriesCount > 0).sort((a, b) => b.seriesCount - a.seriesCount);
});
