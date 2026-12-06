/**
 * PURE stats aggregation (no DB). stats.ts feeds it SQL rows; the snapshot
 * JSON is what /stats, /u/<name>/stats and the profile render (never live
 * compute on a public path).
 *
 * Snapshot v2 (Dec 2026): people are aggregated by person (TMDB id + portrait,
 * not by name, so their tiles link and show a photo), titles carry ids and
 * posters, and the snapshot adds ratings, weekdays, years, languages, a daily
 * map of the last year, the most-watched shows and a few film records. A
 * stored v1 snapshot fails `StatsSnapshotSchema` and is recomputed on read.
 */
import { z } from "zod";
import type { WatchedAtPrecision, WatchEventSource } from "@prisma/client";
import { utcDayKey } from "@/lib/watch-dates";

export interface StatsEventRow {
  kind: "movie" | "episode" | "series";
  titleId: number;
  title: string;
  /** TMDB poster path of the movie / series. */
  posterPath?: string | null;
  /** original_language (ISO 639-1) of the movie / series. */
  language?: string | null;
  runtimeMinutes: number | null;
  /** series.episode_run_time — runtime fallback for episodes. */
  fallbackRuntimes: number[];
  genres: string[];
  /** Production (movie) / origin (series) ISO alpha-2 country CODES for this title. */
  countries: string[];
  year: number | null;
  watchedAt: Date | null;
  /** When the entry was written; orders undated entries for the poster wall. */
  loggedAt?: Date | null;
  precision: WatchedAtPrecision;
  isRewatch: boolean;
  source: WatchEventSource;
  /** watch_events.is_private — the PUBLIC snapshot drops these rows. Absent = public. */
  isPrivate?: boolean;
}

export interface StatsPersonRow {
  /** TMDB person id (persons.tmdb_id): the person page URL. */
  tmdbId: number;
  name: string;
  profilePath: string | null;
  role: "actor" | "director";
  titleKind: "movie" | "series";
  titleId: number;
}

/** One title-level rating (user_ratings, season/episode rows excluded). */
export interface StatsRatingRow {
  kind: "movie" | "series";
  id: number;
  title: string;
  posterPath: string | null;
  /** 1–10 (half stars × 2), null for a heart-only row. */
  score: number | null;
  liked: boolean;
  /** TMDB vote average (0–10) of the title, when we have it. */
  crowd: number | null;
  ratedAt: Date | null;
  /** The rating is only backed by private diary entries / reviews: PUBLIC drops it. */
  privateOnly: boolean;
}

const NameCount = z.object({ name: z.string(), count: z.number() });
const CodeCount = z.object({ code: z.string(), count: z.number() });
const TitleKind = z.enum(["movie", "series"]);
const PersonCount = z.object({
  tmdbId: z.number(),
  name: z.string(),
  profilePath: z.string().nullable(),
  count: z.number(),
});
const TitleRef = z.object({
  kind: TitleKind,
  id: z.number(),
  title: z.string(),
  posterPath: z.string().nullable(),
});

export const STATS_SNAPSHOT_VERSION = 2;
/** Days of per-day counts kept for the activity map (53 weeks). */
export const STATS_DAY_WINDOW = 371;

export const StatsSnapshotSchema = z.object({
  v: z.literal(STATS_SNAPSHOT_VERSION),
  totalWatches: z.number(),
  moviesWatched: z.number(),
  episodesWatched: z.number(),
  seriesTouched: z.number(),
  seriesCompleted: z.number(),
  hoursWatched: z.number(),
  minutesByKind: z.object({ movies: z.number(), series: z.number() }),
  byMonth: z.record(z.string(), z.number()),
  byYear: z.record(
    z.string(),
    z.object({ watches: z.number(), minutes: z.number(), films: z.number(), episodes: z.number() })
  ),
  /** Dated watches per weekday, index 0 = Sunday (UTC). */
  byWeekday: z.array(z.number()).length(7),
  /** Dated watches per UTC day over the last STATS_DAY_WINDOW days. */
  byDay: z.record(z.string(), z.number()),
  firstWatchedAt: z.string().nullable(),
  busiestDay: z.object({ day: z.string(), count: z.number() }).nullable(),
  topGenres: z.array(NameCount),
  topDecades: z.array(z.object({ decade: z.string(), count: z.number() })),
  topCountries: z.array(CodeCount),
  topLanguages: z.array(CodeCount),
  topActors: z.array(PersonCount),
  topDirectors: z.array(PersonCount),
  topSeries: z.array(
    z.object({ id: z.number(), title: z.string(), posterPath: z.string().nullable(), episodes: z.number(), minutes: z.number() })
  ),
  films: z.object({
    averageRuntime: z.number().nullable(),
    longest: TitleRef.extend({ runtime: z.number() }).nullable(),
    oldest: TitleRef.extend({ year: z.number() }).nullable(),
  }),
  /** Most recently watched titles that have a poster (newest first). */
  posterWall: z.array(z.object({ kind: TitleKind, id: z.number(), posterPath: z.string() })),
  longestStreakDays: z.number(),
  currentStreakDays: z.number(),
  rewatches: z.object({
    count: z.number(),
    champions: z.array(TitleRef.extend({ count: z.number() })),
  }),
  ratings: z.object({
    count: z.number(),
    /** Mean score on the 1–10 scale (half stars × 2). */
    average: z.number().nullable(),
    /** Index 0 = score 1 … index 9 = score 10. */
    histogram: z.array(z.number()).length(10),
    loved: z.number(),
    /** Mean of (your score − TMDB average) over titles that have both. */
    crowd: z.object({ titles: z.number(), delta: z.number() }).nullable(),
    topRated: z.array(TitleRef.extend({ score: z.number() })),
  }),
  computedAt: z.string(),
});

export type StatsSnapshot = z.infer<typeof StatsSnapshotSchema>;
export type StatsPersonCount = z.infer<typeof PersonCount>;

/** COALESCE(episode.runtime, avg(series.episode_run_time)) — spec §4.2 user_stats. */
export function effectiveRuntime(row: StatsEventRow): number {
  if (row.runtimeMinutes !== null) return row.runtimeMinutes;
  if (row.fallbackRuntimes.length > 0) {
    return Math.round(
      row.fallbackRuntimes.reduce((a, b) => a + b, 0) / row.fallbackRuntimes.length
    );
  }
  return 0;
}

function sortedCounts(counts: Map<string, number>, n: number): Array<[string, number]> {
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n);
}

function bump(map: Map<string, number>, key: string, by = 1): void {
  map.set(key, (map.get(key) ?? 0) + by);
}

const DAY_MS = 86_400_000;

function dayTime(day: string): number {
  return Date.parse(`${day}T00:00:00Z`);
}

function longestStreak(days: Set<string>): number {
  const sorted = [...days].sort();
  let longest = 0;
  let run = 0;
  let prev: number | null = null;
  for (const day of sorted) {
    const t = dayTime(day);
    run = prev !== null && t - prev === DAY_MS ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = t;
  }
  return longest;
}

/**
 * Current streak = consecutive dated days ending at the most recent watch,
 * but only "alive" if that most recent day is today or yesterday (UTC). A gap
 * to two+ days ago means the streak has lapsed → 0.
 */
function currentStreak(days: Set<string>, now: Date): number {
  if (days.size === 0) return 0;
  const todayT = dayTime(utcDayKey(now));
  const dayTs = new Set([...days].map(dayTime));
  const mostRecent = Math.max(...dayTs);
  if (todayT - mostRecent > DAY_MS) return 0;
  let streak = 0;
  let cursor = mostRecent;
  while (dayTs.has(cursor)) {
    streak += 1;
    cursor -= DAY_MS;
  }
  return streak;
}

export interface ComputeStatsOptions {
  /** Honest Wrapped: drop BACKFILL/IMPORT noise (spec: source column exists for this). */
  excludeImported?: boolean;
  /** "Now" for current-streak liveness and the day window; defaults to wall clock. */
  now?: Date;
  /** Title-level ratings (see StatsRatingRow). */
  ratings?: StatsRatingRow[];
  /** Series the user finished (series_progress status COMPLETED). */
  completedSeriesIds?: number[];
}

type Kind = "movie" | "series";
const titleKey = (kind: Kind, id: number) => `${kind === "movie" ? "m" : "s"}${id}`;
const kindOf = (row: StatsEventRow): Kind => (row.kind === "movie" ? "movie" : "series");

function computeRatings(rows: StatsRatingRow[]): StatsSnapshot["ratings"] {
  const histogram = new Array<number>(10).fill(0);
  let sum = 0;
  let scored = 0;
  let loved = 0;
  let crowdSum = 0;
  let crowdN = 0;
  for (const r of rows) {
    if (r.liked) loved += 1;
    if (r.score === null || r.score < 1 || r.score > 10) continue;
    histogram[r.score - 1] += 1;
    sum += r.score;
    scored += 1;
    if (r.crowd !== null && r.crowd > 0) {
      crowdSum += r.score - r.crowd;
      crowdN += 1;
    }
  }
  const topRated = rows
    .filter((r): r is StatsRatingRow & { score: number } => r.score !== null && r.score >= 1)
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(b.liked) - Number(a.liked) ||
        (b.ratedAt?.getTime() ?? 0) - (a.ratedAt?.getTime() ?? 0) ||
        a.title.localeCompare(b.title)
    )
    .slice(0, 12)
    .map((r) => ({ kind: r.kind, id: r.id, title: r.title, posterPath: r.posterPath, score: r.score }));
  return {
    count: scored,
    average: scored > 0 ? Math.round((sum / scored) * 100) / 100 : null,
    histogram,
    loved,
    crowd: crowdN > 0 ? { titles: crowdN, delta: Math.round((crowdSum / crowdN) * 100) / 100 } : null,
    topRated,
  };
}

export function computeStats(
  allRows: StatsEventRow[],
  people: StatsPersonRow[],
  opts: ComputeStatsOptions = {}
): StatsSnapshot {
  const rows = opts.excludeImported
    ? allRows.filter((r) => r.source === "LOGGED")
    : allRows;
  const now = opts.now ?? new Date();
  const windowStart = utcDayKey(new Date(dayTime(utcDayKey(now)) - (STATS_DAY_WINDOW - 1) * DAY_MS));

  const movieIds = new Set<number>();
  const seriesIds = new Set<number>();
  const genreCounts = new Map<string, number>();
  const decadeCounts = new Map<string, number>();
  const countryCounts = new Map<string, number>();
  const languageCounts = new Map<string, number>();
  const byMonth = new Map<string, number>();
  const byDayAll = new Map<string, number>();
  const byWeekday = new Array<number>(7).fill(0);
  const byYear = new Map<string, { watches: number; minutes: number; films: Set<number>; episodes: number }>();
  // Rewatch champions = titles ranked by REWATCH events only (a binged series
  // shares one titleId across episodes, so counting every watch read as "13×").
  const rewatchByTitle = new Map<string, { kind: Kind; id: number; title: string; posterPath: string | null; count: number }>();
  const seriesTotals = new Map<number, { title: string; posterPath: string | null; episodes: number; minutes: number }>();
  // Most recent sighting per title, for the poster wall.
  const lastSeen = new Map<string, { kind: Kind; id: number; posterPath: string | null; at: number }>();
  // Taste breakdown counts each TITLE once (keyed by kind+id: a movie id and a
  // series id can collide numerically).
  const seenTitleForTaste = new Set<string>();
  const filmRuntimes = new Map<number, { title: string; posterPath: string | null; runtime: number | null; year: number | null }>();
  let minutes = 0;
  let movieMinutes = 0;
  let episodes = 0;
  let rewatchCount = 0;
  let firstWatched: number | null = null;

  for (const row of rows) {
    const runtime = effectiveRuntime(row);
    const kind = kindOf(row);
    const key = titleKey(kind, row.titleId);
    const posterPath = row.posterPath ?? null;
    minutes += runtime;
    if (row.kind === "movie") {
      movieIds.add(row.titleId);
      movieMinutes += runtime;
      if (!filmRuntimes.has(row.titleId)) {
        filmRuntimes.set(row.titleId, { title: row.title, posterPath, runtime: row.runtimeMinutes, year: row.year });
      }
    } else {
      seriesIds.add(row.titleId);
      const s = seriesTotals.get(row.titleId) ?? { title: row.title, posterPath, episodes: 0, minutes: 0 };
      if (row.kind === "episode") s.episodes += 1;
      s.minutes += runtime;
      seriesTotals.set(row.titleId, s);
    }
    if (row.kind === "episode") episodes += 1;
    if (row.isRewatch) {
      rewatchCount += 1;
      const entry = rewatchByTitle.get(key);
      if (entry) entry.count += 1;
      else rewatchByTitle.set(key, { kind, id: row.titleId, title: row.title, posterPath, count: 1 });
    }
    if (!seenTitleForTaste.has(key)) {
      seenTitleForTaste.add(key);
      for (const g of row.genres) bump(genreCounts, g);
      for (const c of row.countries) bump(countryCounts, c);
      if (row.language) bump(languageCounts, row.language);
      if (row.year !== null) bump(decadeCounts, `${Math.floor(row.year / 10) * 10}s`);
    }
    const seenAt = (row.watchedAt ?? row.loggedAt ?? null)?.getTime() ?? 0;
    const prev = lastSeen.get(key);
    if (!prev || seenAt > prev.at) lastSeen.set(key, { kind, id: row.titleId, posterPath, at: seenAt });

    // Dated activity stays per watch_event: 13 episodes in a month IS 13 units.
    if (row.watchedAt !== null && row.precision !== "UNKNOWN") {
      const day = utcDayKey(row.watchedAt);
      bump(byDayAll, day);
      bump(byMonth, day.slice(0, 7));
      byWeekday[row.watchedAt.getUTCDay()] += 1;
      const y = byYear.get(day.slice(0, 4)) ?? { watches: 0, minutes: 0, films: new Set<number>(), episodes: 0 };
      y.watches += 1;
      y.minutes += runtime;
      if (row.kind === "movie") y.films.add(row.titleId);
      if (row.kind === "episode") y.episodes += 1;
      byYear.set(day.slice(0, 4), y);
      const t = row.watchedAt.getTime();
      if (firstWatched === null || t < firstWatched) firstWatched = t;
    }
  }

  // People: one count per distinct title, per person and role.
  const watched = new Set([...[...movieIds].map((id) => titleKey("movie", id)), ...[...seriesIds].map((id) => titleKey("series", id))]);
  const personTitles = new Map<string, { person: StatsPersonRow; titles: Set<string> }>();
  for (const p of people) {
    const tk = titleKey(p.titleKind, p.titleId);
    if (!watched.has(tk)) continue;
    const pk = `${p.role}:${p.tmdbId}`;
    const entry = personTitles.get(pk) ?? { person: p, titles: new Set<string>() };
    entry.titles.add(tk);
    personTitles.set(pk, entry);
  }
  const topPeople = (role: StatsPersonRow["role"]) =>
    [...personTitles.values()]
      .filter((e) => e.person.role === role)
      .map((e) => ({ tmdbId: e.person.tmdbId, name: e.person.name, profilePath: e.person.profilePath, count: e.titles.size }))
      .sort((a, b) => b.count - a.count || Number(b.profilePath !== null) - Number(a.profilePath !== null) || a.name.localeCompare(b.name))
      .slice(0, 12);

  const champions = [...rewatchByTitle.values()]
    .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title))
    .slice(0, 8);

  let busiestDay: { day: string; count: number } | null = null;
  const byDay: Record<string, number> = {};
  for (const [day, count] of byDayAll) {
    if (!busiestDay || count > busiestDay.count || (count === busiestDay.count && day > busiestDay.day)) {
      busiestDay = { day, count };
    }
    if (day >= windowStart) byDay[day] = count;
  }

  const films = [...filmRuntimes.entries()];
  const timed = films.filter(([, f]) => f.runtime !== null && f.runtime > 0);
  const longest = timed.reduce<(typeof timed)[number] | null>(
    (best, cur) => (best === null || (cur[1].runtime ?? 0) > (best[1].runtime ?? 0) ? cur : best),
    null
  );
  const dated = films.filter(([, f]) => f.year !== null && f.year > 1870);
  const oldest = dated.reduce<(typeof dated)[number] | null>(
    (best, cur) => (best === null || (cur[1].year ?? 0) < (best[1].year ?? 0) ? cur : best),
    null
  );

  const completed = new Set(opts.completedSeriesIds ?? []);

  return {
    v: STATS_SNAPSHOT_VERSION,
    totalWatches: rows.length,
    moviesWatched: movieIds.size,
    episodesWatched: episodes,
    seriesTouched: seriesIds.size,
    seriesCompleted: completed.size,
    hoursWatched: Math.round((minutes / 60) * 100) / 100,
    minutesByKind: { movies: movieMinutes, series: minutes - movieMinutes },
    byMonth: Object.fromEntries(byMonth),
    byYear: Object.fromEntries(
      [...byYear.entries()].map(([year, y]) => [
        year,
        { watches: y.watches, minutes: y.minutes, films: y.films.size, episodes: y.episodes },
      ])
    ),
    byWeekday,
    byDay,
    firstWatchedAt: firstWatched !== null ? new Date(firstWatched).toISOString() : null,
    busiestDay,
    topGenres: sortedCounts(genreCounts, 10).map(([name, count]) => ({ name, count })),
    topDecades: sortedCounts(decadeCounts, 12).map(([decade, count]) => ({ decade, count })),
    topCountries: sortedCounts(countryCounts, 20).map(([code, count]) => ({ code, count })),
    topLanguages: sortedCounts(languageCounts, 12).map(([code, count]) => ({ code, count })),
    topActors: topPeople("actor"),
    topDirectors: topPeople("director"),
    topSeries: [...seriesTotals.entries()]
      .filter(([, s]) => s.episodes > 0)
      .sort((a, b) => b[1].episodes - a[1].episodes || b[1].minutes - a[1].minutes || a[1].title.localeCompare(b[1].title))
      .slice(0, 12)
      .map(([id, s]) => ({ id, title: s.title, posterPath: s.posterPath, episodes: s.episodes, minutes: s.minutes })),
    films: {
      averageRuntime:
        timed.length > 0
          ? Math.round(timed.reduce((sum, [, f]) => sum + (f.runtime ?? 0), 0) / timed.length)
          : null,
      longest: longest
        ? { kind: "movie", id: longest[0], title: longest[1].title, posterPath: longest[1].posterPath, runtime: longest[1].runtime ?? 0 }
        : null,
      oldest: oldest
        ? { kind: "movie", id: oldest[0], title: oldest[1].title, posterPath: oldest[1].posterPath, year: oldest[1].year ?? 0 }
        : null,
    },
    posterWall: [...lastSeen.values()]
      .filter((t): t is typeof t & { posterPath: string } => t.posterPath !== null)
      .sort((a, b) => b.at - a.at)
      .slice(0, 36)
      .map((t) => ({ kind: t.kind, id: t.id, posterPath: t.posterPath })),
    longestStreakDays: longestStreak(new Set(byDayAll.keys())),
    currentStreakDays: currentStreak(new Set(byDayAll.keys()), now),
    rewatches: { count: rewatchCount, champions },
    ratings: computeRatings(opts.ratings ?? []),
    computedAt: now.toISOString(),
  };
}

/**
 * Both projections from ONE fetch: `full` (owner's /stats, includes private
 * watches) and `public` (profile surfaces — private watch rows dropped BEFORE
 * aggregation, so private titles never reach genres/countries/people/hours;
 * ratings backed only by private entries dropped; a finished series counts
 * only when it has a public watch). People rows need no extra filtering:
 * computeStats keeps only people whose title appears in the rows it was given.
 */
export function computeStatsPair(
  allRows: StatsEventRow[],
  people: StatsPersonRow[],
  opts: ComputeStatsOptions = {}
): { full: StatsSnapshot; public: StatsSnapshot } {
  const publicRows = allRows.filter((r) => r.isPrivate !== true);
  // A finish is credited publicly only when EVERY watch of the series is public
  // (same rule as the taste profile, taste-profile.md hard rule 1).
  const privateSeries = new Set(
    allRows.filter((r) => r.kind !== "movie" && r.isPrivate === true).map((r) => r.titleId)
  );
  const publicSeries = new Set(
    publicRows.filter((r) => r.kind !== "movie" && !privateSeries.has(r.titleId)).map((r) => r.titleId)
  );
  return {
    full: computeStats(allRows, people, opts),
    public: computeStats(publicRows, people, {
      ...opts,
      ratings: (opts.ratings ?? []).filter((r) => !r.privateOnly),
      completedSeriesIds: (opts.completedSeriesIds ?? []).filter((id) => publicSeries.has(id)),
    }),
  };
}
