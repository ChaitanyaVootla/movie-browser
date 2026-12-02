/*
 * What the year in review counts, in one place. The services filter TMDB with
 * these values and the pages print them, so a number and its caption cannot
 * drift apart. Plain data, safe to import from client components.
 *
 * A FILM is what an industry count means by one: a feature that was released.
 * TMDB cannot say that directly, so it is built from what TMDB can filter
 * (measured on 2 Dec 2026; figures are TMDB entries dated 2024, a finished year):
 *
 *   every entry                                         54,629
 *   runtime of 60 minutes or more                       17,372
 *   ... and at least one TMDB vote                       8,411
 *   ... and not tagged TV Movie                          7,898
 *   ... and not keyworded stand-up or concert film       7,808   <- a film
 *
 * - FEATURE_MINUTES is 60, not the Academy's 40. The 40 to 59 minute band adds
 *   about 1,000 entries a year, and its most voted ones are streaming
 *   documentary specials, stand-up sets and TV animation specials, not features.
 * - MIN_VOTES is 1. An entry nobody has rated is nearly always a stub: a
 *   student film, a home video, a title a volunteer added and left. A floor of
 *   3 halves the count again (4,731) and 5 leaves 3,605, which cuts real films
 *   from countries with few TMDB users. The cost of any floor: a film that
 *   opened last week may have no vote yet, so the newest months of a running
 *   year read low, and the pages say so.
 * - A film must also be out: nothing dated after today is counted.
 * - NOT USED IN THE WORLDWIDE COUNTS: TMDB's release type ("theatrical"). The
 *   discover API ignores `with_release_type` unless a `region` is given (the
 *   same 4,760 came back for theatrical, digital and TV), so it cannot filter a
 *   year total or a month.
 *
 * A COUNTRY'S COUNT is the one place the release type can be used, and it is
 * its own definition (`discoverHomeReleases` in year-metrics.ts): a feature
 * film (60 minutes or more, not a TV movie, stand-up special or concert film)
 * first released in the year that lists the country as an origin AND has a
 * theatrical release (TMDB types 2 and 3) dated in the year IN THAT SAME
 * COUNTRY. No vote floor: a count that needs votes follows how many TMDB users
 * a country has, not how many films it released. "First released in the year"
 * (the primary release date) is what keeps re-releases out: without it the
 * most voted "2026 film" was Fight Club for the United States and Pan's
 * Labyrinth for Mexico, and the counts ran about 10% higher.
 * Measured for 2024: US 1,172, IN 824, FR 408, JP 371, CN 326, ES 242, DE 239,
 * BR 233, IT 230, KR 206, GB 201, NG 34. It is the only definition tried under
 * which India outranks Brazil, as real output does (the unfiltered count had
 * Brazil 2,667 and India 1,733; with a vote floor India fell to 550).
 * It is still TMDB's record and not a national tally, and the page must say so:
 * against industry counts for 2024 it is 45% of India's cinema releases (824 of
 * 1,823, FICCI-EY), 54% of Japan's (371 of 685, Eiren) and 3% of the films
 * Nigeria's board classified (34 of 1,088), but 118% of Brazil's releases (233
 * against 197), 132% of the films France's CNC approved (408 against 309) and
 * 206% of all releases in the United States and Canada (1,172 against 569).
 * The counts were dropped from the page for a few hours on 2 Dec 2026 for that
 * reason; the owner asked for the right count, not no count, so they are back
 * with this definition and the caveat beside them.
 *
 * A SERIES is scripted (TMDB types Scripted and Miniseries), first aired in the
 * year, on or before today, and has at least one TMDB vote: 3,518 of the 12,000
 * or so entries dated 2024. Reality, documentary, talk, news and video entries
 * are out, and so are entries nobody has rated.
 *
 * VOTE_FLOORS are for the scored lists: the lowest round floors at which the
 * top of each list is a widely released title in 2024, 2025 and 2026 alike. At
 * 400 votes the top film of 2026 was a direct-to-video title with 518; at 120
 * the top series of 2025 was a set of lyric videos with 145. Higher floors
 * (2,000 for films, 300 for series) leave too few titles to rank twenty in a
 * running year (27 films and 20 series for 2026). The genre lists use the film
 * floor: at 500 the 518-vote title led three genres. A genre can then show
 * fewer than three films, or none.
 */

/** A film is feature length: TMDB lists a runtime of at least this many minutes. */
export const FEATURE_MINUTES = 60;

/** A film or a series needs this many TMDB votes to be counted: one, to drop stub entries. */
export const MIN_VOTES = 1;

/** TMDB film genres that are not cinema features: 10770 is TV Movie. */
export const EXCLUDED_FILM_GENRES: readonly number[] = [10770];

/** TMDB keywords for recordings listed as films: 9716 stand-up comedy, 156205 concert film. */
export const EXCLUDED_FILM_KEYWORDS: readonly number[] = [9716, 156205];

/** TMDB release types that are a cinema release: 2 is Theatrical (limited), 3 is Theatrical. */
export const HOME_RELEASE_TYPES: readonly number[] = [2, 3];

/** TMDB series types that count as a series: 2 is Miniseries, 4 is Scripted. */
export const SERIES_TYPES: readonly number[] = [2, 4];

/** Votes a title needs before its TMDB user score is ranked. */
export const VOTE_FLOORS = { film: 1000, series: 200, genre: 1000 } as const;

/** What a film count covers, as a noun phrase. */
export const FILM_PHRASE = "feature films";

/** What a series count covers, as a noun phrase. */
export const SERIES_PHRASE = "scripted series and miniseries";

/** One sentence for a chapter that counts films. */
export const FILM_SENTENCE = `A feature film here is a TMDB entry that runs ${FEATURE_MINUTES} minutes or more, has been released and has at least one TMDB vote, so shorts, TV movies, stand-up specials, concert films and entries nobody has rated are not counted.`;

/** The one limitation a film count cannot get around. */
export const FILM_LIMIT_SENTENCE =
  "TMDB cannot separate cinema releases from streaming and video releases worldwide, so features of every kind of release are counted.";

/** One sentence for the countries chapter: what a country's count is. */
export const COUNTRY_FILM_SENTENCE = `A count here is the new feature films (${FEATURE_MINUTES} minutes or more, no TV movies, stand-up specials or concert films, no re-releases) from a country that TMDB lists with a cinema release in that same country dated in the year.`;

/**
 * What a country's count is not. Two-sided on purpose: the counts run low for
 * some countries and high for others (the figures are at the top of this file).
 */
export const COUNTRY_LIMIT_SENTENCE =
  "These are TMDB's records, not national tallies: for 2024 they come to about half of the cinema releases the industry counted in India and Japan, and to more than the official count in France and the United States.";

/** One sentence for a chapter that counts series. */
export const SERIES_SENTENCE =
  "A series here is one that TMDB types as scripted or as a miniseries, that has first aired and has at least one TMDB vote, so reality, documentary, talk and news shows and entries nobody has rated are not counted.";
