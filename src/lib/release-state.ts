/**
 * Release state of a title: is it out, when does it come out, and can we say
 * it is in theaters. ONE place for the decision and for the wording, so a card,
 * the hero, the detail page, the metadata and the `.md` twin cannot disagree.
 *
 * Pure: every function takes "today" as a "YYYY-MM-DD" string. Nothing here
 * reads the clock except `todayString()`, which callers invoke themselves
 * (client components through `useToday`, so ISR HTML never bakes in a stale day;
 * see `src/hooks/use-today.ts`).
 *
 * Dates are calendar days (TMDB `release_date` / `first_air_date`), compared as
 * days, never as instants: `new Date("2026-12-04") > new Date()` is false from
 * 00:00 UTC, which made a film "Just Released" the evening before in every
 * timezone west of UTC.
 */

export type ReleaseMediaType = "movie" | "series";

/**
 * - `upcoming`: dated in the future.
 * - `undated`: no date, and TMDB's status says it is not out.
 * - `released`: dated today or earlier.
 * - `canceled`: canceled before it came out.
 * - `unknown`: not enough to say (no date and no status, or "today" not known yet).
 */
export type ReleasePhase = "upcoming" | "undated" | "released" | "canceled" | "unknown";

/**
 * How long after its release date a film with no streaming, rental or purchase
 * option may be called "In theaters".
 *
 * 45 days, on purpose shorter than the 60 to 90 that first comes to mind:
 * - TMDB's own now-playing list is a window of about six weeks;
 * - the usual exclusive cinema window is 30 to 45 days (17 to 31 days to
 *   premium rental for several US studios, about eight weeks to streaming for
 *   Hindi films);
 * - past six weeks, "no provider data" means missing data far more often than
 *   "still on screens". A wrong "In theaters" is worse than no label.
 */
export const IN_THEATERS_WINDOW_DAYS = 45;

/**
 * How long after its release date a JustWatch cinema listing is believed.
 *
 * A listing is not proof on its own. Checked on 3 Dec 2026: JustWatch listed
 * cinema offers for films that are not out yet (advance tickets), for films
 * four and five months old that also had four streaming options, and for The
 * Matrix (1999) in the US. So it only counts while a long cinema run is still
 * plausible: 60 days. Titles that young are also re-scraped at least weekly
 * (`src/lib/data-freshness.ts`); older ones monthly or slower.
 */
export const CINEMA_LISTING_MAX_DAYS = 60;

/** TMDB release types: 2 = theatrical (limited), 3 = theatrical. */
const THEATRICAL_RELEASE_TYPES: readonly number[] = [2, 3];

const MOVIE_PRE_RELEASE_STATUSES: readonly string[] = [
  "Rumored",
  "Planned",
  "In Production",
  "Post Production",
];
const SERIES_PRE_RELEASE_STATUSES: readonly string[] = ["Planned", "In Production", "Pilot"];

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;
const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const MS_PER_DAY = 86_400_000;

interface DayParts {
  year: number;
  /** 1-12 */
  month: number;
  day: number;
}

/** Parse the leading "YYYY-MM-DD" of a string. Null when it is not a real day. */
function parseDay(value: string | null | undefined): DayParts | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  // Reject days the month does not have (Feb 30), which Date would roll over.
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  return { year, month, day };
}

function dayNumber(parts: DayParts): number {
  return Math.round(Date.UTC(parts.year, parts.month - 1, parts.day) / MS_PER_DAY);
}

/**
 * The calendar day of `now` in the runtime's own timezone, as "YYYY-MM-DD".
 * The viewer's local day in a browser, the server's day (UTC in production) on
 * the server.
 */
export function todayString(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * Whole days from `date` to `today`: positive in the past, 0 today, negative in
 * the future. Null when either is not a date.
 */
export function daysSince(date: string | null | undefined, today: string): number | null {
  const d = parseDay(date);
  const t = parseDay(today);
  if (!d || !t) return null;
  return dayNumber(t) - dayNumber(d);
}

/** True when `date` is a real day after `today`. */
export function isAfterToday(date: string | null | undefined, today: string): boolean {
  const days = daysSince(date, today);
  return days !== null && days < 0;
}

/** "Dec 16", or "Dec 16, 2027" when the year is not `today`'s year. */
export function formatShortDate(date: string | null | undefined, today?: string | null): string {
  const d = parseDay(date);
  if (!d) return "";
  const base = `${MONTHS_SHORT[d.month - 1]} ${d.day}`;
  const currentYear = parseDay(today)?.year;
  return currentYear === d.year ? base : `${base}, ${d.year}`;
}

/** "Dec 2026". */
export function formatMonthYear(date: string | null | undefined): string {
  const d = parseDay(date);
  return d ? `${MONTHS_SHORT[d.month - 1]} ${d.year}` : "";
}

/**
 * The day `months` calendar months before `today`, as "YYYY-MM-DD" (the day of
 * the month is kept, clamped to the 28th so every month has it). ISO days
 * compare as strings, so `date >= monthsBefore(today, 6)` is a valid test.
 */
export function monthsBefore(today: string, months: number): string {
  const t = parseDay(today);
  if (!t) return "";
  const index = t.year * 12 + (t.month - 1) - months;
  const year = Math.floor(index / 12);
  const month = String((index % 12) + 1).padStart(2, "0");
  const day = String(Math.min(t.day, 28)).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** "December 16, 2026". */
export function formatLongDate(date: string | null | undefined): string {
  const d = parseDay(date);
  return d ? `${MONTHS_LONG[d.month - 1]} ${d.day}, ${d.year}` : "";
}

export interface ReleaseInput {
  mediaType: ReleaseMediaType;
  /** TMDB `release_date` (movie) or `first_air_date` (series), "YYYY-MM-DD". */
  date?: string | null;
  /** TMDB status ("Released", "Post Production", "Returning Series", …). */
  status?: string | null;
  /**
   * Whether ANY streaming, rental or purchase option is known for the title,
   * in the viewer's country or a fallback one. Leave undefined when the caller
   * has no watch data at all (list cards): "In theaters" is then never claimed.
   */
  hasWatchOptions?: boolean | null;
  /**
   * TMDB release types known for the film across countries (1 premiere,
   * 2 limited theatrical, 3 theatrical, 4 digital, 5 physical, 6 TV). May be
   * partial; empty or undefined means unknown.
   */
  releaseTypes?: readonly number[] | null;
  /**
   * Earliest digital, physical or TV release TMDB lists in any country
   * ("YYYY-MM-DD"), when known.
   */
  homeReleaseDate?: string | null;
  /**
   * JustWatch lists the film as showing in cinemas in the viewer's country
   * (`cinemaCountries` in `src/lib/watch-options.ts`). The one direct signal;
   * everything else about "In theaters" is inference.
   */
  cinemaListed?: boolean | null;
}

export interface ReleaseInfo {
  phase: ReleasePhase;
  /** Not out yet: `upcoming` or `undated`. */
  isUnreleased: boolean;
  /** Days since the date (negative = still to come). Null without a date or a today. */
  daysSinceRelease: number | null;
  /** See `IN_THEATERS_WINDOW_DAYS` and the rule in `getReleaseInfo`. Movies only. */
  inTheaters: boolean;
  /**
   * What to show where a rating would be, for a title that is not out:
   * "Coming Dec 16", "Premieres Jan 9, 2027", "Not released yet", "Canceled".
   * Null for a released or unknown title.
   */
  chip: string | null;
  /** The date alone, for a small chip over card art ("Dec 16"). Null unless `upcoming`. */
  shortChip: string | null;
  /** A full sentence-like phrase for titles/aria ("Releases December 16, 2026"). Null without a date. */
  phrase: string | null;
  /**
   * The label of the date row: "Releases" / "Released", "Premieres" / "First
   * aired". Tense-neutral ("Release date", "First air date") while the phase is
   * unknown. Null without a date.
   */
  dateLabel: string | null;
}

function isPreRelease(mediaType: ReleaseMediaType, status: string | null | undefined): boolean {
  if (!status) return false;
  return (
    mediaType === "movie" ? MOVIE_PRE_RELEASE_STATUSES : SERIES_PRE_RELEASE_STATUSES
  ).includes(status);
}

/**
 * The release state and its wording.
 *
 * `today` is "YYYY-MM-DD", or null when the caller does not know the day yet (a
 * client component before it mounts, with no server day handed down). With null
 * nothing date-relative is claimed: the label is tense-neutral and there is no
 * chip, so cached HTML can never say "Releases" about a film that is out.
 *
 * "In theaters" needs a movie (a series never is) that is out, and that TMDB
 * does not still list as in production (status "Released" or absent). Then
 * EITHER the direct signal:
 *   A. JustWatch lists a cinema offer for the viewer's country
 *      (`cinemaListed`), and the film is at most `CINEMA_LISTING_MAX_DAYS` old;
 * OR the inference, where every condition must hold:
 *   1. its date is today or at most `IN_THEATERS_WINDOW_DAYS` ago;
 *   2. the caller KNOWS there is no streaming, rental or purchase option
 *      (`hasWatchOptions === false`; unknown is not enough);
 *   3. the known release types do not rule it out: if we know any and none is
 *      theatrical (a streaming original, a TV film, a festival premiere), no claim;
 *   4. no digital, physical or TV release has happened yet, as far as TMDB
 *      lists one: after that the film is out for home viewing somewhere, and
 *      having no watch option means our provider data is missing.
 */
export function getReleaseInfo(input: ReleaseInput, today: string | null): ReleaseInfo {
  const { mediaType, status } = input;
  const isMovie = mediaType === "movie";
  const hasDate = parseDay(input.date) !== null;
  const days = today ? daysSince(input.date, today) : null;

  let phase: ReleasePhase = "unknown";
  if (status === "Canceled" && (days === null || days < 0)) {
    // A canceled SERIES that already aired is simply a released series.
    phase = hasDate && days === null ? "unknown" : "canceled";
  } else if (days !== null) {
    phase = days < 0 ? "upcoming" : "released";
  } else if (!hasDate && isPreRelease(mediaType, status)) {
    phase = "undated";
  }

  const isUnreleased = phase === "upcoming" || phase === "undated";

  const types = input.releaseTypes ?? [];
  const typesRuleOutCinema =
    types.length > 0 && !types.some((t) => THEATRICAL_RELEASE_TYPES.includes(t));
  const homeDays = today ? daysSince(input.homeReleaseDate, today) : null;
  const outForHomeViewing = homeDays !== null && homeDays >= 0;
  const listed = input.cinemaListed === true && days !== null && days <= CINEMA_LISTING_MAX_DAYS;
  const inferred =
    days !== null &&
    days <= IN_THEATERS_WINDOW_DAYS &&
    input.hasWatchOptions === false &&
    !typesRuleOutCinema &&
    !outForHomeViewing;
  const inTheaters =
    isMovie && phase === "released" && (!status || status === "Released") && (listed || inferred);

  const short = formatShortDate(input.date, today);
  const long = formatLongDate(input.date);

  let chip: string | null = null;
  if (phase === "upcoming") chip = `${isMovie ? "Coming" : "Premieres"} ${short}`;
  else if (phase === "undated") chip = isMovie ? "Not released yet" : "Not aired yet";
  else if (phase === "canceled") chip = "Canceled";

  let dateLabel: string | null = null;
  let phrase: string | null = null;
  if (hasDate) {
    if (phase === "upcoming") dateLabel = isMovie ? "Releases" : "Premieres";
    else if (phase === "released") dateLabel = isMovie ? "Released" : "First aired";
    else dateLabel = isMovie ? "Release date" : "First air date";
    phrase = `${dateLabel} ${long}`;
  }

  return {
    phase,
    isUnreleased,
    daysSinceRelease: days,
    inTheaters,
    chip,
    shortChip: phase === "upcoming" ? short : null,
    phrase,
    dateLabel,
  };
}
