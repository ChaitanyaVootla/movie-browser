import "server-only";

import type { BoxOfficeData, MakeupData, PeopleData } from "@/server/services/year-metrics";
import {
  VOTE_FLOORS,
  getBest,
  getBoxOffice,
  getCalendar,
  getCountries,
  getGenres,
  getPeople,
  getStreaming,
  type BestData,
  type CalendarData,
  type CountriesData,
  type StreamingData,
  type YearHub,
  type YearTitle,
} from "@/server/services/year-review";
import {
  COUNTRY_FILM_SENTENCE,
  COUNTRY_LIMIT_SENTENCE,
  FEATURE_MINUTES,
  FILM_LIMIT_SENTENCE,
  FILM_PHRASE,
  FILM_SENTENCE,
  SERIES_PHRASE,
  SERIES_SENTENCE,
} from "./definitions";
import { LENSES, isYearOver, yearSpan, type LensSlug } from "./lenses";
import { compactMoney, formatRuntime, number, percent } from "./year-format";

/*
 * SPIKE: what a lens says about itself, computed from its data: the headline
 * figure (shared by the hub card and the lens page header, which morph into
 * each other), the search title and description, and the ranked lists that go
 * into JSON-LD. No number in here is hardcoded.
 *
 * Every sentence that carries a number says what was counted and that the
 * source is TMDB. Lists ordered by TMDB votes say "most voted" and lists ordered
 * by TMDB popularity say "most popular on TMDB"; neither is ever "most watched".
 *
 * A finished year (`isYearOver`) drops the caveats that only fit a year still
 * running: grosses that will rise, films still to open.
 */

export interface LensEntry {
  name: string;
  /** Site-relative path. */
  path: string;
}

export interface LensView {
  slug: LensSlug;
  /** h1 on the page, title on the hub card. */
  heading: string;
  metaTitle: string;
  description: string;
  /** The single biggest number, set large. */
  figure: string;
  /** What the figure counts, when it is not obvious from the figure itself. */
  unit: string | null;
  /** One line of context for the figure. */
  context: string;
  /** What is counted, from what sample. Shown under the h1. */
  note: string;
  /** Up to four TMDB image paths (posters or portraits). */
  art: string[];
  /** Ranked lists for ItemList JSON-LD. */
  lists: { name: string; entries: LensEntry[] }[];
}

function headingFor(slug: LensSlug, year: number): string {
  return LENSES.find((lens) => lens.slug === slug)?.heading(year) ?? String(year);
}

function titleEntries(titles: YearTitle[]): LensEntry[] {
  return titles.map((title) => ({ name: title.title, path: title.href }));
}

function artOf(paths: (string | null)[]): string[] {
  const unique = new Set<string>();
  for (const path of paths) {
    if (path) unique.add(path);
    if (unique.size === 4) break;
  }
  return [...unique];
}

function uniqueTitles(titles: YearTitle[], max: number): YearTitle[] {
  const seen = new Set<string>();
  const unique: YearTitle[] = [];
  for (const title of titles) {
    if (seen.has(title.href)) continue;
    seen.add(title.href);
    unique.push(title);
    if (unique.length === max) break;
  }
  return unique;
}

export function boxOfficeView(year: number, data: BoxOfficeData): LensView {
  const { rows } = data;
  const top = rows[0];
  const count = rows.length;
  const total = compactMoney.format(data.total);
  return {
    slug: "box-office",
    heading: headingFor("box-office", year),
    metaTitle: `Highest-grossing movies of ${year}: top ${count || 25}`,
    description: top
      ? `The ${count} highest-grossing movies of ${year}, ranked by worldwide box office as reported to TMDB. ${top.title} leads with ${compactMoney.format(top.revenue)}, and the ${count} grossed ${total} together.`
      : `The highest-grossing movies of ${year}, ranked by worldwide box office as reported to TMDB.`,
    figure: count > 0 ? total : "$0",
    unit: null,
    context: top
      ? `Combined worldwide gross of the ${count} highest-grossing films, as reported to TMDB. ${top.title} is first.`
      : "No grosses have been reported to TMDB yet.",
    note: `The films released in ${year} with the highest worldwide gross, ranked. Gross and budget are as reported to TMDB by its contributors${isYearOver(year) ? "." : ", and figures for recent releases are incomplete and will rise."} A film whose gross nobody has entered on TMDB is missing from the list.`,
    art: artOf(rows.map((row) => row.posterPath)),
    lists: [{ name: `Highest-grossing films of ${year}`, entries: titleEntries(rows) }],
  };
}

export function bestView(year: number, data: BestData): LensView {
  const film = data.films[0];
  const series = data.series[0];
  const filmScore = film?.score != null ? film.score.toFixed(1) : null;
  const seriesScore = series?.score != null ? series.score.toFixed(1) : null;
  const lead = [
    film && filmScore ? `${film.title} leads the films at ${filmScore}` : null,
    series && seriesScore ? `${series.title} leads the series at ${seriesScore}` : null,
  ].filter((part): part is string => part !== null);
  return {
    slug: "best",
    heading: headingFor("best", year),
    metaTitle: `Best movies and TV shows of ${year} by TMDB score`,
    description: `The movies and TV shows of ${year} with the highest TMDB user score${lead.length > 0 ? `: ${lead.join(", and ")}` : ""}. The top ${data.films.length} films (at least ${number.format(VOTE_FLOORS.film)} votes), the top ${data.series.length} series (at least ${number.format(VOTE_FLOORS.series)} votes), and the highest-scored film in ${data.byGenre.length} genres.`,
    figure: filmScore ?? "0.0",
    unit: "out of 10",
    context: film
      ? `${film.title} has the highest TMDB user score of any ${year} film with at least ${number.format(VOTE_FLOORS.film)} votes.`
      : `No ${year} film has ${number.format(VOTE_FLOORS.film)} votes on TMDB yet.`,
    note: `The films and series of ${year} with the highest TMDB user score, which is an average of votes by TMDB users and not a critics' score. A film needs at least ${number.format(VOTE_FLOORS.film)} votes and a series at least ${number.format(VOTE_FLOORS.series)}, so a few hundred early fans cannot put a title on top. Films are released features of ${FEATURE_MINUTES} minutes or more (no TV movies, stand-up specials or concert films), and series are ${SERIES_PHRASE}.`,
    art: artOf(data.films.map((title) => title.posterPath)),
    lists: [
      { name: `Films of ${year} with the highest TMDB score`, entries: titleEntries(data.films) },
      { name: `Series of ${year} with the highest TMDB score`, entries: titleEntries(data.series) },
    ],
  };
}

export function countriesView(year: number, data: CountriesData): LensView {
  const { countries } = data;
  const count = countries.length;
  // Ranked by `filmCount`, so these are the two countries with the most.
  const top = countries[0];
  const second = countries[1];
  const topFilms = countries
    .map((country) => country.films[0])
    .filter((title): title is YearTitle => title !== undefined);
  return {
    slug: "countries",
    heading: headingFor("countries", year),
    metaTitle: `Movies of ${year} by country: ${count} countries`,
    description: top
      ? `Movies of ${year} by country, for ${count} countries: how many ${FILM_PHRASE} from each TMDB lists with a cinema release at home ${yearSpan(year)}, ${number.format(top.filmCount)} for ${top.name}${second ? ` and ${number.format(second.filmCount)} for ${second.name}` : ""}, with the five from each that have the most TMDB votes. These are TMDB's records, not national tallies.`
      : `Movies of ${year} by country of origin, with the films from each country that have the most TMDB votes.`,
    figure: top ? number.format(top.filmCount) : "0",
    unit: top ? `feature films, ${top.name}` : null,
    context: top
      ? `TMDB lists that many ${FILM_PHRASE} from ${top.name} with a cinema release there ${yearSpan(year)}, the most of the ${count} countries covered.${second ? ` ${second.name} is next with ${number.format(second.filmCount)}.` : ""}`
      : "No releases are listed on TMDB yet.",
    note: `${count} countries ranked by their own cinema releases ${yearSpan(year)}, with the five films from each that have the most votes on TMDB. ${COUNTRY_FILM_SENTENCE} ${COUNTRY_LIMIT_SENTENCE} A co-production counts for every country that made it and released it in cinemas.`,
    art: artOf(topFilms.map((title) => title.posterPath)),
    lists: [
      {
        name: `The ${year} film with the most TMDB votes from each country`,
        entries: titleEntries(topFilms),
      },
    ],
  };
}

export function peopleView(year: number, data: PeopleData): LensView {
  const top = data.actors[0];
  const directors = data.directors.length;
  return {
    slug: "people",
    heading: headingFor("people", year),
    metaTitle: `Busiest actors and directors of ${year}`,
    description: top
      ? `The busiest actors and directors of ${year}. ${top.name} is in ${top.films.length} of the year's ${data.sample} most popular films on TMDB, and ${data.actors.length} actors appear in more than one.${directors > 0 ? " Plus the directors of those films." : ""}`
      : `The busiest actors and directors of ${year}, counted across the year's most popular films on TMDB.`,
    figure: top ? String(top.films.length) : "0",
    unit: "films",
    context: top
      ? `${top.name} is in the first eight billed cast of ${top.films.length} of the ${data.sample} most popular ${year} films on TMDB.`
      : "No actor is in more than one of the most popular films yet.",
    note: `Actors and directors credited on the ${data.sample} films of ${year} with the highest popularity score on TMDB, which follows activity on TMDB today and is not an audience figure. It is a sample, not every film of the year. An actor counts when they are in the first eight billed cast of a film. ${isYearOver(year) ? "Voice roles count." : "Voice roles count. Films still to open do not."}`,
    art: artOf(data.actors.map((person) => person.profilePath)),
    lists: [
      {
        name: `Busiest actors of ${year}`,
        entries: data.actors.map((person) => ({ name: person.name, path: person.href })),
      },
      {
        name: `Directors of the most popular films of ${year} on TMDB`,
        entries: data.directors.map((person) => ({ name: person.name, path: person.href })),
      },
    ],
  };
}

export function streamingView(year: number, data: StreamingData): LensView {
  const { streamers } = data;
  const top = streamers[0];
  const counts = streamers
    .slice(0, 3)
    .map((row) => `${number.format(row.seriesCount)} on ${row.name}`)
    .join(", ");
  const all = uniqueTitles(
    streamers.flatMap((row) => row.series),
    30
  );
  return {
    slug: "streaming",
    heading: headingFor("streaming", year),
    metaTitle: `New TV series of ${year} by streaming service`,
    description: top
      ? `New TV series of ${year} by streaming service, as listed on TMDB: ${counts}. Counts are ${SERIES_PHRASE}. With the eight most popular on TMDB from each of ${streamers.length} services.`
      : `New TV series of ${year} by streaming service, with the most popular new series on TMDB from each.`,
    figure: top ? number.format(top.seriesCount) : "0",
    unit: "new series",
    context: top
      ? `TMDB lists ${top.name} as a network on more new ${SERIES_PHRASE} than any of the other ${Math.max(0, streamers.length - 1)} services counted.`
      : "No new series are listed on TMDB yet.",
    note: `Series that first aired ${yearSpan(year)} and list each service as a network on TMDB, with the eight from each that are most popular on TMDB. ${SERIES_SENTENCE} Licensed and co-produced series are included, so one series can appear under two services, and a count is a count of TMDB entries, not a service's own tally.`,
    art: artOf((top?.series ?? []).map((title) => title.posterPath)),
    lists: [{ name: `Most popular new series of ${year} on TMDB`, entries: titleEntries(all) }],
  };
}

export function calendarView(year: number, data: CalendarData): LensView {
  const busiest = [...data.months].sort((a, b) => b.movieCount - a.movieCount)[0];
  const tops = data.months
    .map((month) => month.films[0])
    .filter((title): title is YearTitle => title !== undefined);
  const upcoming = data.upcoming.length;
  // In a running year the newest months have few votes yet, so naming a busiest month would mislead.
  const peak =
    isYearOver(year) && busiest && busiest.movieCount > 0
      ? { name: busiest.name, count: number.format(busiest.movieCount) }
      : null;
  return {
    slug: "calendar",
    heading: headingFor("calendar", year),
    metaTitle: `${year} movie release calendar, month by month`,
    description:
      busiest && busiest.movieCount > 0
        ? `The ${year} movie release calendar, month by month: TMDB lists ${number.format(data.totalFilms)} ${FILM_PHRASE} released ${yearSpan(year)}${peak ? `, ${peak.count} of them in ${peak.name}` : ""}. With the six films of each month that have the most TMDB votes.${upcoming > 0 ? ` Plus ${upcoming} films still to come.` : ""}`
        : `The ${year} movie release calendar, month by month, with the films of each month that have the most TMDB votes.`,
    figure: number.format(data.totalFilms),
    unit: "feature films",
    context:
      busiest && busiest.movieCount > 0
        ? `TMDB lists that many ${FILM_PHRASE} released ${yearSpan(year)}: ${FEATURE_MINUTES} minutes or more, with at least one TMDB vote. ${peak ? `${peak.name} has the most, ${peak.count}.` : "The newest months are still gathering votes and will rise."}`
        : "No releases are listed on TMDB yet.",
    note: `Every month of ${year} with the six films released in it that have the most votes on TMDB, by primary release date. That date is usually a film's first opening in any country, so it can fall before the release where you live. ${FILM_SENTENCE} ${FILM_LIMIT_SENTENCE}${isYearOver(year) ? "" : " A film that opened in the last few weeks may have no vote yet, so the newest months will rise."}`,
    art: artOf(tops.map((title) => title.posterPath)),
    lists: [
      {
        name: `The film with the most TMDB votes from each month of ${year}`,
        entries: titleEntries(tops),
      },
    ],
  };
}

export function genresView(year: number, data: MakeupData): LensView {
  const { genres, languages, runtimes } = data;
  const top = genres.rows[0];
  const share = top ? percent(top.count, genres.sample) : 0;
  const films = uniqueTitles(
    genres.rows.flatMap((row) => row.films),
    20
  );
  const extras = [
    languages.sample > 0
      ? `${languages.nonEnglish} of the ${languages.sample} most popular were not made in English`
      : null,
    runtimes.sample > 0
      ? `the average runtime was ${formatRuntime(runtimes.averageMinutes)}`
      : null,
  ].filter((part): part is string => part !== null);
  return {
    slug: "genres",
    heading: headingFor("genres", year),
    metaTitle: `Most popular movie genres of ${year}`,
    description: top
      ? `The most popular movie genres of ${year}: ${top.name} leads with ${top.count} of the ${genres.sample} most popular films on TMDB.${extras.length > 0 ? ` Also: ${extras.join(", and ")}.` : ""}`
      : `The most popular movie genres of ${year}, with languages, runtimes and franchise ties.`,
    figure: `${share}%`,
    unit: top ? top.name.toLowerCase() : null,
    context: top
      ? `${top.name} is the most common genre, on ${top.count} of the ${genres.sample} most popular ${year} films on TMDB.`
      : "No films are listed on TMDB yet.",
    note: `Genres, original languages, runtimes and franchise ties of the ${year} films with the highest popularity score on TMDB, which follows activity on TMDB today and is not an audience figure. This is a sample of released feature films, not every film of the year. Genres count the ${genres.sample} most popular, and a film can count toward more than one. The other sections count the top 100.`,
    art: artOf(films.map((title) => title.posterPath)),
    lists: [
      { name: `Most popular films of ${year} on TMDB by genre`, entries: titleEntries(films) },
    ],
  };
}

/** One lens's view, loading only that lens's data. */
export async function getLensView(year: number, slug: LensSlug): Promise<LensView> {
  switch (slug) {
    case "box-office":
      return boxOfficeView(year, await getBoxOffice(year));
    case "best":
      return bestView(year, await getBest(year));
    case "countries":
      return countriesView(year, await getCountries(year));
    case "people":
      return peopleView(year, await getPeople(year));
    case "streaming":
      return streamingView(year, await getStreaming(year));
    case "calendar":
      return calendarView(year, await getCalendar(year));
    case "genres":
      return genresView(year, await getGenres(year));
  }
}

/** Every lens's view, from data the hub has already loaded. */
export function hubViews(hub: YearHub): LensView[] {
  const { year } = hub;
  return [
    boxOfficeView(year, hub.boxOffice),
    bestView(year, hub.best),
    countriesView(year, hub.countries),
    peopleView(year, hub.people),
    streamingView(year, hub.streaming),
    calendarView(year, hub.calendar),
    genresView(year, hub.genres),
  ];
}
