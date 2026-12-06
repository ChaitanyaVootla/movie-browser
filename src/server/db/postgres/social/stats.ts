/**
 * user_stats lazy snapshot: recompute on read when dirty or >24h old.
 * Logged-in /stats may compute live; PUBLIC profiles and Wrapped render from
 * the snapshot ONLY (crawlers hammer them).
 *
 * TWO projections are stored (privacy fix, Oct 2026): `stats` = FULL (the
 * owner's /stats, private watches included) and `public_stats` = PUBLIC
 * (`is_private = false` rows only) for /u/* and anything another user sees.
 * Before this, the public profile counted private watches in its films/hours/
 * genres/countries/people.
 */
import type { WatchedAtPrecision, WatchEventSource } from "@prisma/client";
import { prisma } from "@/server/db/postgres";
import {
  computeStats,
  computeStatsPair,
  StatsSnapshotSchema,
  type ComputeStatsOptions,
  type StatsEventRow,
  type StatsPersonRow,
  type StatsRatingRow,
  type StatsSnapshot,
} from "./stats-compute";

const STATS_TTL_MS = 24 * 60 * 60 * 1000;
const TOP_CAST_ORDER = 5; // top-billed cast only

interface MovieEventRaw {
  title_id: number;
  title: string;
  poster_path: string | null;
  language: string | null;
  created_at: Date;
  runtime: number | null;
  year: number | null;
  watched_at: Date | null;
  precision: WatchedAtPrecision;
  is_rewatch: boolean;
  is_private: boolean;
  source: WatchEventSource;
  genres: string[];
  countries: string[];
}

interface SeriesEventRaw extends MovieEventRaw {
  episode_number: number | null;
  fallback_runtimes: number[] | null;
}

async function fetchEventRows(userId: number): Promise<StatsEventRow[]> {
  const movieRows = await prisma.$queryRaw<MovieEventRaw[]>`
    SELECT we.movie_id AS title_id, m.title, m.runtime,
           m.poster_path, m.original_language AS language, we.created_at,
           EXTRACT(YEAR FROM m.release_date)::int AS year,
           we.watched_at, we.watched_at_precision AS precision,
           we.is_rewatch, we.is_private, we.source,
           COALESCE(array_agg(DISTINCT g.name) FILTER (WHERE g.name IS NOT NULL), '{}') AS genres,
           COALESCE(array_agg(DISTINCT mc.country_code) FILTER (WHERE mc.country_code IS NOT NULL), '{}') AS countries
    FROM watch_events we
    JOIN movies m ON m.id = we.movie_id
    LEFT JOIN movie_genres mg ON mg.movie_id = m.id
    LEFT JOIN genres g ON g.id = mg.genre_id
    LEFT JOIN movie_countries mc ON mc.movie_id = m.id
    WHERE we.user_id = ${userId} AND we.movie_id IS NOT NULL AND we.kind = 'WATCH'
    GROUP BY we.id, m.id
  `;

  const seriesRows = await prisma.$queryRaw<SeriesEventRaw[]>`
    SELECT we.series_id AS title_id, s.name AS title,
           s.poster_path, s.original_language AS language, we.created_at,
           e.runtime, we.episode_number,
           EXTRACT(YEAR FROM s.first_air_date)::int AS year,
           we.watched_at, we.watched_at_precision AS precision,
           we.is_rewatch, we.is_private, we.source,
           s.episode_run_time AS fallback_runtimes,
           COALESCE(array_agg(DISTINCT g.name) FILTER (WHERE g.name IS NOT NULL), '{}') AS genres,
           COALESCE(array_agg(DISTINCT sc.country_code) FILTER (WHERE sc.country_code IS NOT NULL), '{}') AS countries
    FROM watch_events we
    JOIN series s ON s.id = we.series_id
    LEFT JOIN seasons sn ON sn.series_id = we.series_id AND sn.season_number = we.season_number
    LEFT JOIN episodes e ON e.season_id = sn.id AND e.episode_number = we.episode_number
    LEFT JOIN series_genres sg ON sg.series_id = s.id
    LEFT JOIN genres g ON g.id = sg.genre_id
    LEFT JOIN series_countries sc ON sc.series_id = s.id
    WHERE we.user_id = ${userId} AND we.series_id IS NOT NULL AND we.kind = 'WATCH'
    GROUP BY we.id, s.id, e.runtime
  `;

  const base = (r: MovieEventRaw) => ({
    titleId: r.title_id,
    title: r.title,
    posterPath: r.poster_path,
    language: r.language,
    genres: r.genres,
    countries: r.countries,
    year: r.year,
    watchedAt: r.watched_at,
    loggedAt: r.created_at,
    precision: r.precision,
    isRewatch: r.is_rewatch,
    source: r.source,
    isPrivate: r.is_private,
  });
  const fromMovie = (r: MovieEventRaw): StatsEventRow => ({
    ...base(r),
    kind: "movie",
    runtimeMinutes: r.runtime,
    fallbackRuntimes: [],
  });
  const fromSeries = (r: SeriesEventRaw): StatsEventRow => ({
    ...base(r),
    kind: r.episode_number !== null ? "episode" : "series",
    // series-level events (granularity unknown) get zero runtime — honest hours.
    runtimeMinutes: r.episode_number !== null ? r.runtime : 0,
    // episode_run_time can be NULL (not just {}) on sparse series rows — never crash stats.
    fallbackRuntimes: r.episode_number !== null ? (r.fallback_runtimes ?? []) : [],
  });

  return [...movieRows.map(fromMovie), ...seriesRows.map(fromSeries)];
}

/**
 * Top-billed cast and directors of the watched titles, by PERSON (TMDB id and
 * portrait): the stats people rows link to the person page and show a photo.
 * Adult-flagged people are left out (they would otherwise show on public
 * stats pages; see seo-search-console.md).
 */
async function fetchPeopleRows(
  movieIds: number[],
  seriesIds: number[]
): Promise<StatsPersonRow[]> {
  if (movieIds.length === 0 && seriesIds.length === 0) return [];
  const rows = await prisma.$queryRaw<
    Array<{ tmdb_id: number; name: string; profile_path: string | null; role: string; movie_id: number | null; series_id: number | null }>
  >`
    SELECT p.tmdb_id, p.name, p.profile_path,
           CASE WHEN c.credit_type = 'CAST' THEN 'actor' ELSE 'director' END AS role,
           c.movie_id, c.series_id
    FROM credits c
    JOIN persons p ON p.id = c.person_id
    WHERE (
        (c.movie_id = ANY(${movieIds}::int[]))
        OR (c.series_id = ANY(${seriesIds}::int[]) AND c.is_aggregate = false)
      )
      AND p.adult = false
      AND (
        (c.credit_type = 'CAST' AND c.credit_order IS NOT NULL AND c.credit_order < ${TOP_CAST_ORDER})
        OR (c.credit_type = 'CREW' AND c.job = 'Director')
      )
  `;
  return rows.map((r) => ({
    tmdbId: Number(r.tmdb_id),
    name: r.name,
    profilePath: r.profile_path,
    role: r.role === "actor" ? ("actor" as const) : ("director" as const),
    titleKind: r.movie_id !== null ? ("movie" as const) : ("series" as const),
    titleId: r.movie_id ?? r.series_id ?? 0,
  }));
}

/**
 * Title-level ratings with the TMDB average, and whether only PRIVATE entries
 * back them. The private rule is the one the profile histogram uses
 * (`getPublicScoreHistogramRows`): a rating is private-only when the title has
 * private diary entries / reviews and no public one, or its score was only
 * ever given privately.
 */
async function fetchRatingRows(userId: number): Promise<StatsRatingRow[]> {
  const rows = await prisma.$queryRaw<
    Array<{
      movie_id: number | null;
      series_id: number | null;
      title: string | null;
      poster_path: string | null;
      score: number | null;
      liked: boolean;
      rated_at: Date | null;
      crowd: number | null;
      private_only: boolean;
    }>
  >`
    SELECT ur.movie_id, ur.series_id, ur.score, ur.liked, ur.rated_at,
           COALESCE(m.title, s.name) AS title,
           COALESCE(m.poster_path, s.poster_path) AS poster_path,
           COALESCE(rm.score, rs.score) AS crowd,
           (COALESCE(v.has_private AND NOT v.has_public, false)
             OR COALESCE(v.private_scored AND NOT COALESCE(v.public_scored, false), false)) AS private_only
    FROM user_ratings ur
    LEFT JOIN movies m ON m.id = ur.movie_id
    LEFT JOIN series s ON s.id = ur.series_id
    LEFT JOIN ratings rm ON ur.movie_id IS NOT NULL AND rm.movie_id = ur.movie_id
      AND rm.source_id = (SELECT id FROM data_sources WHERE slug = 'tmdb' LIMIT 1)
    LEFT JOIN ratings rs ON ur.series_id IS NOT NULL AND rs.series_id = ur.series_id
      AND rs.source_id = (SELECT id FROM data_sources WHERE slug = 'tmdb' LIMIT 1)
    LEFT JOIN LATERAL (
      SELECT bool_or(NOT e.is_private) AS has_public,
             bool_or(e.is_private) AS has_private,
             bool_or(NOT e.is_private AND e.scored) AS public_scored,
             bool_or(e.is_private AND e.scored) AS private_scored
      FROM (
        SELECT we.is_private, (we.score IS NOT NULL) AS scored FROM watch_events we
        WHERE we.user_id = ur.user_id
          AND ((ur.movie_id IS NOT NULL AND we.movie_id = ur.movie_id)
            OR (ur.series_id IS NOT NULL AND we.series_id = ur.series_id))
        UNION ALL
        SELECT rv.is_private, true AS scored FROM user_reviews rv
        WHERE rv.user_id = ur.user_id
          AND ((ur.movie_id IS NOT NULL AND rv.movie_id = ur.movie_id)
            OR (ur.series_id IS NOT NULL AND rv.series_id = ur.series_id))
      ) e
    ) v ON true
    WHERE ur.user_id = ${userId}
      AND ur.season_number IS NULL AND ur.episode_number IS NULL
      AND (ur.score IS NOT NULL OR ur.liked)
      AND (ur.movie_id IS NOT NULL OR ur.series_id IS NOT NULL)
  `;
  return rows
    .filter((r) => r.title !== null)
    .map((r) => ({
      kind: r.movie_id !== null ? ("movie" as const) : ("series" as const),
      id: r.movie_id ?? r.series_id ?? 0,
      title: r.title ?? "",
      posterPath: r.poster_path,
      score: r.score !== null ? Number(r.score) : null,
      liked: r.liked,
      crowd: r.crowd !== null ? Number(r.crowd) : null,
      ratedAt: r.rated_at,
      privateOnly: r.private_only,
    }));
}

async function fetchCompletedSeriesIds(userId: number): Promise<number[]> {
  const rows = await prisma.seriesProgress.findMany({
    where: { userId, status: "COMPLETED" },
    select: { seriesId: true },
  });
  return rows.map((r) => r.seriesId);
}

export type StatsScope = "full" | "public";

async function fetchStatsInputs(userId: number) {
  const [events, ratings, completedSeriesIds] = await Promise.all([
    fetchEventRows(userId),
    fetchRatingRows(userId),
    fetchCompletedSeriesIds(userId),
  ]);
  const movieIds = [...new Set(events.filter((e) => e.kind === "movie").map((e) => e.titleId))];
  const seriesIds = [
    ...new Set(events.filter((e) => e.kind !== "movie").map((e) => e.titleId)),
  ];
  const people = await fetchPeopleRows(movieIds, seriesIds);
  return { events, people, ratings, completedSeriesIds };
}

/**
 * `excludeImported` drops BACKFILL/IMPORT events for honest, import-free stats
 * (the "honest Wrapped" surface — spec §4.2). The cached snapshot
 * (`getUserStatsSnapshot`) deliberately keeps imports INCLUDED so profile
 * totals aren't 0 for import-only users; the Wrapped surface (phase 2) calls
 * this directly with `{ excludeImported: true }`, year-scoped, rather than
 * reusing the single cached snapshot. `scope` defaults to "public" — anything
 * rendered for someone other than the owner MUST stay public.
 */
export async function computeUserStats(
  userId: number,
  opts: { excludeImported?: boolean; scope?: StatsScope } = {}
): Promise<StatsSnapshot> {
  const { events, people, ratings, completedSeriesIds } = await fetchStatsInputs(userId);
  const computeOpts: ComputeStatsOptions = { excludeImported: opts.excludeImported, ratings, completedSeriesIds };
  const pair = computeStatsPair(events, people, computeOpts);
  return (opts.scope ?? "public") === "full" ? pair.full : pair.public;
}

/**
 * Recompute BOTH projections from one fetch and store them. Lost-dirty guard
 * (same idea as writeTasteRow): `dirty` is only cleared when `dirty_at` is
 * unchanged since we read it — a markStatsDirty that lands while we compute
 * keeps the row dirty so the next read recomputes again.
 */
export async function refreshUserStatsSnapshot(
  userId: number
): Promise<{ full: StatsSnapshot; public: StatsSnapshot }> {
  const before = await prisma.userStats.findUnique({ where: { userId }, select: { dirtyAt: true } });
  const observed = before?.dirtyAt ?? null;
  const { events, people, ratings, completedSeriesIds } = await fetchStatsInputs(userId);
  const pair = computeStatsPair(events, people, { ratings, completedSeriesIds });
  await writeUserStatsSnapshot(userId, pair, observed);
  return pair;
}

/** Store both projections; clears `dirty` only if `dirty_at` still equals `observedDirtyAt`. */
export async function writeUserStatsSnapshot(
  userId: number,
  pair: { full: StatsSnapshot; public: StatsSnapshot },
  observedDirtyAt: Date | null
): Promise<void> {
  const observed = observedDirtyAt;
  await prisma.$executeRaw`
    INSERT INTO user_stats (user_id, stats, public_stats, computed_at, dirty)
    VALUES (${userId}, ${JSON.stringify(pair.full)}::jsonb, ${JSON.stringify(pair.public)}::jsonb, now(), false)
    ON CONFLICT (user_id) DO UPDATE SET
      stats = EXCLUDED.stats,
      public_stats = EXCLUDED.public_stats,
      computed_at = EXCLUDED.computed_at,
      dirty = CASE WHEN user_stats.dirty_at IS DISTINCT FROM ${observed}::timestamptz AND user_stats.dirty
                   THEN true ELSE false END
  `;
}

/**
 * Lazy snapshot read: serve the stored projection unless dirty or stale
 * (>24h) or missing / an older snapshot version (it fails the schema);
 * recompute+store both otherwise. This is the ONLY read path profile surfaces use.
 *   - scope "public" (default): /u/* and every surface another user can see
 *   - scope "full": the owner's own /stats page
 */
export async function getUserStatsSnapshot(
  userId: number,
  opts: { scope?: StatsScope } = {}
): Promise<StatsSnapshot> {
  const scope = opts.scope ?? "public";
  const row = await prisma.userStats.findUnique({ where: { userId } });
  if (row && !row.dirty && Date.now() - row.computedAt.getTime() < STATS_TTL_MS) {
    const parsed = StatsSnapshotSchema.safeParse(scope === "full" ? row.stats : row.publicStats);
    if (parsed.success) return parsed.data;
  }
  const pair = await refreshUserStatsSnapshot(userId);
  return scope === "full" ? pair.full : pair.public;
}

/** An empty snapshot (a failed read on a fail-open path). */
export function emptyStatsSnapshot(): StatsSnapshot {
  return computeStats([], []);
}
