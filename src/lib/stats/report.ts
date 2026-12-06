/**
 * The stats view model: one pure transform from a stats snapshot to what the
 * stats pages (`/stats`, the owner's full projection, and `/u/<name>/stats`,
 * the public one) and the profile preview print. No clock: "today" is the
 * snapshot's own `computedAt`, so the cached public page and its hydration
 * agree, and every number is as of the same moment.
 */
import { countryName, languageName } from "@/lib/browse/describe";
import { getMediaPath } from "@/lib/utils";
import type { StatsSnapshot } from "@/server/db/postgres/social/stats-compute";

export type StatsKind = "movie" | "series";

export interface StatsTitle {
  kind: StatsKind;
  id: number;
  title: string;
  posterPath: string | null;
  href: string;
}

export interface StatsPerson {
  tmdbId: number;
  name: string;
  profilePath: string | null;
  count: number;
  href: string;
}

export interface StatsSlice {
  label: string;
  count: number;
}

export interface StatsReport {
  /** "YYYY-MM-DD" of the snapshot: the report's "today". */
  asOf: string;
  hasActivity: boolean;
  totals: {
    watches: number;
    hours: number;
    /** Whole days the hours add up to (one decimal under 10). */
    days: number;
    films: number;
    episodes: number;
    shows: number;
    showsFinished: number;
    filmHours: number;
    seriesHours: number;
  };
  firstWatched: string | null;
  /** The snapshot's calendar year so far, against the same span of the year before. */
  year: {
    year: number;
    watches: number;
    hours: number;
    films: number;
    episodes: number;
    /** Watches in the previous year up to the same month (null without any). */
    previousSamePeriod: number | null;
  } | null;
  /** The last 12 months, oldest first, gaps filled with 0. */
  months: { month: string; label: string; count: number }[];
  /** Dated watches per day over the last 53 weeks ("YYYY-MM-DD" → count). */
  byDay: Record<string, number>;
  /** Monday first. */
  weekdays: { label: string; short: string; count: number }[];
  /** Index into `weekdays` of the busiest one (null with no dated watches). */
  peakWeekday: number | null;
  streaks: { current: number; longest: number };
  busiestDay: { day: string; count: number } | null;
  genres: StatsSlice[];
  /** Chronological (the decades read as a timeline). */
  decades: StatsSlice[];
  countries: (StatsSlice & { code: string })[];
  languages: StatsSlice[];
  ratings: {
    count: number;
    /** Mean in stars (0.5–5). */
    averageStars: number | null;
    /** Index 0 = half a star … index 9 = five stars. */
    histogram: number[];
    loved: number;
    /** Your mean minus the TMDB mean on the same titles, in stars. */
    crowdDeltaStars: number | null;
    crowdTitles: number;
    topRated: (StatsTitle & { stars: number })[];
  };
  topSeries: (StatsTitle & { episodes: number; hours: number })[];
  rewatches: { count: number; champions: (StatsTitle & { count: number })[] };
  films: {
    averageRuntime: number | null;
    longest: (StatsTitle & { runtime: number }) | null;
    oldest: (StatsTitle & { year: number }) | null;
  };
  actors: StatsPerson[];
  directors: StatsPerson[];
  posterWall: { kind: StatsKind; id: number; posterPath: string }[];
}

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** Index 0 = Monday. Snapshot weekdays are index 0 = Sunday. */
const WEEKDAYS = [
  ["Monday", "Mon"],
  ["Tuesday", "Tue"],
  ["Wednesday", "Wed"],
  ["Thursday", "Thu"],
  ["Friday", "Fri"],
  ["Saturday", "Sat"],
  ["Sunday", "Sun"],
] as const;

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function title(kind: StatsKind, id: number, name: string, posterPath: string | null): StatsTitle {
  return { kind, id, title: name, posterPath, href: getMediaPath(kind === "movie" ? "movie" : "series", id, name) };
}

/** The 12 months ending with `asOf`'s month, "YYYY-MM", oldest first. */
export function lastTwelveMonths(asOf: string): string[] {
  const y = Number(asOf.slice(0, 4));
  const m = Number(asOf.slice(5, 7)) - 1;
  const out: string[] = [];
  for (let i = 11; i >= 0; i -= 1) {
    const t = y * 12 + m - i;
    out.push(`${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`);
  }
  return out;
}

export function buildStatsReport(s: StatsSnapshot): StatsReport {
  const asOf = s.computedAt.slice(0, 10);
  const hours = Math.round(s.hoursWatched);
  const rawDays = s.hoursWatched / 24;

  const months = lastTwelveMonths(asOf).map((month) => ({
    month,
    label: MONTH_SHORT[Number(month.slice(5, 7)) - 1] ?? month,
    count: s.byMonth[month] ?? 0,
  }));

  const weekdays = WEEKDAYS.map(([label, short], i) => ({ label, short, count: s.byWeekday[(i + 1) % 7] ?? 0 }));
  const peak = weekdays.reduce((best, d, i) => (d.count > (weekdays[best]?.count ?? 0) ? i : best), 0);

  const yearKey = asOf.slice(0, 4);
  const thisYear = s.byYear[yearKey];
  const prevYear = String(Number(yearKey) - 1);
  const monthNow = asOf.slice(5, 7);
  const prevSame = Object.entries(s.byMonth)
    .filter(([month]) => month.startsWith(`${prevYear}-`) && month.slice(5, 7) <= monthNow)
    .reduce((sum, [, n]) => sum + n, 0);
  const hadPrevYear = s.byYear[prevYear] !== undefined;

  const r = s.ratings;
  return {
    asOf,
    hasActivity: s.totalWatches > 0,
    totals: {
      watches: s.totalWatches,
      hours,
      days: rawDays >= 10 ? Math.round(rawDays) : round1(rawDays),
      films: s.moviesWatched,
      episodes: s.episodesWatched,
      shows: s.seriesTouched,
      showsFinished: s.seriesCompleted,
      filmHours: Math.round(s.minutesByKind.movies / 60),
      seriesHours: Math.round(s.minutesByKind.series / 60),
    },
    firstWatched: s.firstWatchedAt ? s.firstWatchedAt.slice(0, 10) : null,
    year: thisYear
      ? {
          year: Number(yearKey),
          watches: thisYear.watches,
          hours: Math.round(thisYear.minutes / 60),
          films: thisYear.films,
          episodes: thisYear.episodes,
          previousSamePeriod: hadPrevYear ? prevSame : null,
        }
      : null,
    months,
    byDay: s.byDay,
    weekdays,
    peakWeekday: weekdays.some((d) => d.count > 0) ? peak : null,
    streaks: { current: s.currentStreakDays, longest: s.longestStreakDays },
    busiestDay: s.busiestDay,
    genres: s.topGenres.map((g) => ({ label: g.name, count: g.count })),
    decades: [...s.topDecades]
      .sort((a, b) => a.decade.localeCompare(b.decade))
      .map((d) => ({ label: d.decade, count: d.count })),
    countries: s.topCountries.map((c) => ({ code: c.code, label: countryName(c.code), count: c.count })),
    languages: s.topLanguages.map((l) => ({ label: languageName(l.code), count: l.count })),
    ratings: {
      count: r.count,
      averageStars: r.average !== null ? round1(r.average / 2) : null,
      histogram: r.histogram,
      loved: r.loved,
      crowdDeltaStars: r.crowd ? round1(r.crowd.delta / 2) : null,
      crowdTitles: r.crowd?.titles ?? 0,
      topRated: r.topRated.map((t) => ({ ...title(t.kind, t.id, t.title, t.posterPath), stars: t.score / 2 })),
    },
    topSeries: s.topSeries.map((t) => ({
      ...title("series", t.id, t.title, t.posterPath),
      episodes: t.episodes,
      hours: Math.round(t.minutes / 60),
    })),
    rewatches: {
      count: s.rewatches.count,
      champions: s.rewatches.champions.map((t) => ({ ...title(t.kind, t.id, t.title, t.posterPath), count: t.count })),
    },
    films: {
      averageRuntime: s.films.averageRuntime,
      longest: s.films.longest
        ? { ...title("movie", s.films.longest.id, s.films.longest.title, s.films.longest.posterPath), runtime: s.films.longest.runtime }
        : null,
      oldest: s.films.oldest
        ? { ...title("movie", s.films.oldest.id, s.films.oldest.title, s.films.oldest.posterPath), year: s.films.oldest.year }
        : null,
    },
    actors: s.topActors.map((p) => ({ ...p, href: getMediaPath("person", p.tmdbId, p.name) })),
    directors: s.topDirectors.map((p) => ({ ...p, href: getMediaPath("person", p.tmdbId, p.name) })),
    posterWall: s.posterWall,
  };
}

/** "2h 16m" / "52m". */
export function formatRuntime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** "1 film" / "12 films". */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}
