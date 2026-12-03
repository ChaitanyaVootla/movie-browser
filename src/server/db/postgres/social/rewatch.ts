/**
 * The viewer's own film history for the home "Watch again" row — ONE read.
 *
 * Read-only, bounded by the viewer's own history (never a catalog scan):
 * - candidates = films with a positive signal (score >= 7, heart, thumb up),
 *   Four Favorites, films watched twice or more, and watched/rated films whose
 *   collection has an entry opening inside the sequel window;
 * - the sequel lookup starts from the collections of the viewer's own films
 *   (`movies_collection_id_idx`), not from a release-date range scan;
 * - at most `REWATCH_POOL_LIMIT` candidates (cheap pre-rank), and only those get
 *   the per-title service lookup (`watch_options (movie_id, country_code)` index).
 *
 * Private watches are used on purpose: this is the viewer's own data, shown only
 * to them through a POST server action (never cacheable HTML). Adult films and
 * "Not for me" dismissals are left out. Selection, ranking and wording are pure:
 * `src/lib/rewatch/select.ts`.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/postgres";
import type { RewatchHistoryRow } from "@/lib/rewatch/select";

/** Candidate cap before the service lookup. A heavy diary has a few hundred positives. */
export const REWATCH_POOL_LIMIT = 400;

interface RawRow {
  id: number;
  title: string;
  backdrop_path: string | null;
  poster_path: string | null;
  release_date: string | null;
  collection_id: number | null;
  watch_count: number;
  last_seen: string | null;
  score: number | null;
  thumb: number | null;
  liked: boolean;
  rated_on: string | null;
  favorite: boolean;
  sequel_title: string | null;
  sequel_date: string | null;
  provider: string | null;
  provider_logo: string | null;
}

/**
 * @param window  the sequel release-date range (`sequelWindow(today)`)
 * @param country ISO 3166-1 alpha-2 for the service lookup, or null to skip it
 */
export async function fetchRewatchHistory(
  userId: number,
  window: { from: string; to: string },
  country: string | null
): Promise<RewatchHistoryRow[]> {
  const rows = await prisma.$queryRaw<RawRow[]>(Prisma.sql`
    WITH watched AS (
      SELECT we.movie_id,
             count(*)::int AS watch_count,
             -- A dateless watch (BACKFILL, imports, the rating cascade) has no
             -- watched_at; the day it was written is the latest it can have been.
             max(COALESCE(we.watched_at, we.created_at)) AS last_seen
      FROM watch_events we
      WHERE we.user_id = ${userId} AND we.kind = 'WATCH' AND we.movie_id IS NOT NULL
      GROUP BY we.movie_id
    ),
    rated AS (
      SELECT ur.movie_id, ur.score, ur.rating AS thumb, ur.liked,
             COALESCE(ur.rated_at, ur.created_at) AS rated_on
      FROM user_ratings ur
      WHERE ur.user_id = ${userId} AND ur.movie_id IS NOT NULL
    ),
    favs AS (
      SELECT DISTINCT li.movie_id
      FROM list_items li JOIN lists l ON l.id = li.list_id
      WHERE l.owner_id = ${userId} AND l.kind = 'FOUR_FAVORITES' AND li.movie_id IS NOT NULL
    ),
    seen AS (
      SELECT movie_id FROM watched UNION SELECT movie_id FROM rated
    ),
    my_collections AS (
      SELECT DISTINCT m.collection_id
      FROM seen s JOIN movies m ON m.id = s.movie_id
      WHERE m.collection_id IS NOT NULL
    ),
    upcoming AS (
      SELECT u.id, u.collection_id, u.title, u.release_date
      FROM movies u JOIN my_collections c ON c.collection_id = u.collection_id
      WHERE u.release_date >= ${window.from}::date AND u.release_date <= ${window.to}::date
        AND u.adult IS NOT TRUE
        AND NOT EXISTS (SELECT 1 FROM watched w2 WHERE w2.movie_id = u.id)
    ),
    pool AS (
      SELECT s.movie_id,
             w.watch_count, w.last_seen,
             r.score, r.thumb, COALESCE(r.liked, false) AS liked, r.rated_on,
             (f.movie_id IS NOT NULL) AS favorite,
             m.title, m.backdrop_path, m.poster_path, m.release_date, m.collection_id,
             sq.title AS sequel_title, sq.release_date AS sequel_date
      FROM seen s
      JOIN movies m ON m.id = s.movie_id
      LEFT JOIN watched w ON w.movie_id = s.movie_id
      LEFT JOIN rated r ON r.movie_id = s.movie_id
      LEFT JOIN favs f ON f.movie_id = s.movie_id
      LEFT JOIN LATERAL (
        SELECT up.title, up.release_date
        FROM upcoming up
        WHERE up.collection_id = m.collection_id
          AND (m.release_date IS NULL OR up.release_date > m.release_date)
        ORDER BY up.release_date
        LIMIT 1
      ) sq ON true
      WHERE m.adult IS NOT TRUE
        AND m.backdrop_path IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM rec_feedback rf
          WHERE rf.user_id = ${userId} AND rf.movie_id = s.movie_id AND rf.kind = 'DISMISS'
        )
        AND (r.score IS NULL OR r.score > 6)
        AND (r.thumb IS NULL OR r.thumb > 0)
        AND (
          r.score >= 7 OR r.liked OR r.thumb = 1 OR f.movie_id IS NOT NULL
          OR w.watch_count >= 2 OR sq.title IS NOT NULL
        )
      ORDER BY (sq.title IS NOT NULL) DESC, (f.movie_id IS NOT NULL) DESC,
               r.score DESC NULLS LAST, COALESCE(r.liked, false) DESC,
               w.watch_count DESC NULLS LAST, s.movie_id
      LIMIT ${REWATCH_POOL_LIMIT}
    )
    SELECT p.movie_id AS id, p.title, p.backdrop_path, p.poster_path,
           to_char(p.release_date, 'YYYY-MM-DD') AS release_date,
           p.collection_id,
           COALESCE(p.watch_count, 0)::int AS watch_count,
           to_char(p.last_seen, 'YYYY-MM-DD') AS last_seen,
           p.score, p.thumb, p.liked,
           to_char(p.rated_on, 'YYYY-MM-DD') AS rated_on,
           p.favorite, p.sequel_title,
           to_char(p.sequel_date, 'YYYY-MM-DD') AS sequel_date,
           prov.name AS provider, prov.logo_path AS provider_logo
    FROM pool p
    LEFT JOIN LATERAL (
      SELECT sp.name, sp.logo_path
      FROM watch_options wo JOIN streaming_providers sp ON sp.id = wo.provider_id
      WHERE ${country}::text IS NOT NULL
        AND wo.movie_id = p.movie_id AND wo.country_code = ${country}::text
        AND wo.type IN ('FLATRATE', 'FREE', 'ADS')
      ORDER BY sp.priority, sp.name
      LIMIT 1
    ) prov ON true
  `);

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    backdropPath: r.backdrop_path,
    posterPath: r.poster_path,
    releaseDate: r.release_date,
    collectionId: r.collection_id,
    watchCount: r.watch_count,
    lastSeen: r.last_seen,
    score: r.score,
    thumb: r.thumb,
    liked: r.liked,
    ratedOn: r.rated_on,
    favorite: r.favorite,
    sequelTitle: r.sequel_title,
    sequelDate: r.sequel_date,
    provider: r.provider,
    providerLogo: r.provider_logo,
  }));
}
