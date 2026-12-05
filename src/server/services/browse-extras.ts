import "server-only";

/**
 * What the /browse detailed list adds to a discover result, for one page of
 * titles: our one-liner, the runtime (or seasons), IMDb and Rotten Tomatoes,
 * and the services carrying it in the viewer's country.
 *
 * - READ-ONLY Postgres, four bounded queries by primary key / indexed FK. It
 *   never calls TMDB, never hydrates, never generates: a title missing from the
 *   database just comes back without extras (the row still shows the discover
 *   data). Same cost model as `getTitleHooks` and the `.md` layer.
 * - Fails open: any error gives an empty result, so the list renders anyway.
 * - Served by GET /browse/extras, which the edge caches (see route.ts).
 */
import { prisma } from "@/server/db/postgres";
import {
  getMovieRatingsBatchDirect,
  getSeriesRatingsBatchDirect,
} from "@/server/db/cached-queries";
import { getTitleHooks } from "@/server/services/title-hooks";
import { canonicalService } from "@/lib/browse/services";
import { hookFor } from "@/lib/features/title-hooks";
import { combineRatings } from "@/lib/ratings";
import { dataLogger } from "@/lib/logger";
import type { ExternalRating } from "@/types";

const log = dataLogger.child({ service: "browse-extras" });

/** Most titles one request may ask about (a discover page is 20). */
export const MAX_EXTRAS_IDS = 40;

export interface BrowseService {
  name: string;
  logo: string | null;
}

export interface BrowseExtra {
  hook: string | null;
  /** The overview, cut to a few lines, only when there is no hook (discover results carry none). */
  overview: string | null;
  /** Minutes (movies) or a typical episode's minutes (series). */
  runtime: number | null;
  seasons: number | null;
  /** Series only: "Returning Series", "Ended", "Canceled"… */
  status: string | null;
  /** IMDb, Rotten Tomatoes… (TMDB is added by the client from the discover row). */
  ratings: ExternalRating[];
  /** Subscription, free and ad-supported services in the region. */
  services: BrowseService[];
  /** True when it can only be rented or bought there. */
  rentOrBuy: boolean;
}

export type BrowseExtras = Record<number, BrowseExtra>;

/** Enough for three lines of a row; the cut lands on a word. */
const OVERVIEW_CHARS = 280;

function shortOverview(text: string | null): string | null {
  const t = text?.trim();
  if (!t) return null;
  if (t.length <= OVERVIEW_CHARS) return t;
  const cut = t.slice(0, OVERVIEW_CHARS);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:.\s]+$/, "")}…`;
}

const STREAM_TYPES = new Set(["FLATRATE", "FREE", "ADS"]);
const MAX_SERVICES = 4;

export async function getBrowseExtras(
  media: "movie" | "tv",
  region: string,
  ids: number[]
): Promise<BrowseExtras> {
  const list = ids.slice(0, MAX_EXTRAS_IDS);
  if (list.length === 0) return {};
  const isMovie = media === "movie";
  try {
    const [basics, ratingDocs, options, hooks] = await Promise.all([
      isMovie
        ? prisma.movie.findMany({
            where: { id: { in: list } },
            select: { id: true, runtime: true, overview: true },
          })
        : prisma.series.findMany({
            where: { id: { in: list } },
            select: {
              id: true,
              numberOfSeasons: true,
              status: true,
              episodeRunTime: true,
              overview: true,
            },
          }),
      isMovie ? getMovieRatingsBatchDirect(list) : getSeriesRatingsBatchDirect(list),
      prisma.watchOption.findMany({
        where: {
          ...(isMovie ? { movieId: { in: list } } : { seriesId: { in: list } }),
          countryCode: region,
        },
        select: {
          movieId: true,
          seriesId: true,
          type: true,
          provider: { select: { name: true, logoPath: true, priority: true } },
        },
      }),
      getTitleHooks(list.map((id) => ({ id, mediaType: isMovie ? "movie" : "series" }))),
    ]);

    const out: BrowseExtras = {};
    const entry = (id: number): BrowseExtra =>
      (out[id] ??= {
        hook: hookFor(hooks, { id, mediaType: isMovie ? "movie" : "series" }),
        overview: null,
        runtime: null,
        seasons: null,
        status: null,
        ratings: [],
        services: [],
        rentOrBuy: false,
      });

    for (const id of list) entry(id);

    for (const row of basics) {
      const e = entry(row.id);
      if (!e.hook) e.overview = shortOverview(row.overview);
      if ("runtime" in row) e.runtime = row.runtime && row.runtime > 0 ? row.runtime : null;
      if ("numberOfSeasons" in row) {
        e.seasons = row.numberOfSeasons ?? null;
        e.status = row.status ?? null;
        e.runtime = row.episodeRunTime.find((m) => m > 0) ?? null;
      }
    }

    for (const doc of ratingDocs) {
      entry(doc.id).ratings = combineRatings(doc.googleData, doc.external_data).map((r) => ({
        name: r.label,
        rating: r.score.toString(),
        link: r.link,
        certified: r.certified,
        sentiment: r.sentiment,
      }));
    }

    const byTitle = new Map<number, typeof options>();
    for (const o of options) {
      const id = (isMovie ? o.movieId : o.seriesId) ?? 0;
      byTitle.set(id, [...(byTitle.get(id) ?? []), o]);
    }
    for (const [id, rows] of byTitle) {
      const e = entry(id);
      // One logo per service: the plain service before its channels and tiers,
      // then TMDB's display priority.
      const streams = rows
        .filter((o) => STREAM_TYPES.has(o.type))
        .map((o) => ({ ...canonicalService(o.provider.name), o }))
        .sort(
          (a, b) =>
            Number(a.variant) - Number(b.variant) || a.o.provider.priority - b.o.provider.priority
        );
      const seen = new Set<string>();
      for (const s of streams) {
        if (seen.has(s.key)) continue;
        seen.add(s.key);
        if (e.services.length < MAX_SERVICES)
          e.services.push({ name: s.name, logo: s.o.provider.logoPath });
      }
      e.rentOrBuy = e.services.length === 0 && rows.some((o) => !STREAM_TYPES.has(o.type));
    }
    return out;
  } catch (error: unknown) {
    log.warn({ event: "browse_extras_failed", media, region, error: String(error) });
    return {};
  }
}
