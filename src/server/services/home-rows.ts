import "server-only";

import {
  discoverMovies,
  fetchFromTMDB,
  getNowPlayingMovies,
  getSeriesImages,
  getTrendingAll,
  getTrendingMovies,
  getTrendingPeople,
  getTrendingTV,
} from "@/server/services/tmdb";
import { getTrendingTrailers } from "@/server/actions/trending";
import { getTitleHooks } from "@/server/services/title-hooks";
import { getCachedMovieRatingsBatch } from "@/server/db/cached-queries";
import { combineRatings } from "@/lib/ratings";
import { SSR_RENDER_COUNTRY } from "@/server/utils/media-data";
import { NO_HOOKS, hookFor, type TitleHooks } from "@/lib/features/title-hooks";
import { CACHE_DURATIONS, MOVIE_GENRES, TV_GENRES } from "@/lib/constants";
import { todayString } from "@/lib/release-state";
import { getMediaPath } from "@/lib/utils";
import { pickCandidates } from "@/components/features/home/rows/pick";
import {
  JUST_ADDED_MIN,
  JUST_ADDED_SEND,
  STREAMING_SEND,
  THEATER_TILES,
} from "@/components/features/home/rows/limits";
import {
  PICK_FLOOR,
  floorJustAdded,
  goodEnoughPick,
} from "@/components/features/home/rows/viewer-filter";
import type { ExternalRating } from "@/types";
import type {
  HomeAnniversary,
  HomeFeature,
  HomePerson,
  HomeRowsData,
  HomeService,
  HomeServiceList,
  HomeTitle,
  HomeTrailer,
} from "@/components/features/home/rows/types";

/*
 * Everything the home page sections below the hero need, in one place.
 *
 * - TMDB through the shared cache, plus TWO read-only database calls: the AI
 *   one-liners (`getTitleHooks`) and the ratings of the films shown large
 *   (`getCachedMovieRatingsBatch`). Both fail open: with the database down the
 *   page renders with taglines and the TMDB score. The home page is ISR (4
 *   hours), so a cold render makes these calls once per revalidation: about 8
 *   list calls, up to 41 title-detail calls, 12 series-logo calls, up to 5
 *   service lists and 6 anniversary lists.
 * - Every call is wrapped (`safe`): a failed call, or one slower than 6s, empties
 *   its own section and nothing else.
 * - Every request starts as soon as its inputs exist: the anniversary lists with
 *   the first lists, series logos and per-service lists chained off the one list
 *   each needs, the film details before the two database reads (only the final
 *   merge needs those).
 * - Where-to-watch and "in theaters" are for `SSR_RENDER_COUNTRY`, like the
 *   rest of the cached home page. Making them follow the visitor's country
 *   needs a client-side read (as the hero's watch options do) and is not done.
 * - Nothing here is worded relative to "today". Sections that need the day
 *   take `day` and run it through `useToday` / `getReleaseInfo`.
 */

const REGION = SSR_RENDER_COUNTRY;

interface RawTitle {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
  vote_count?: number;
  genre_ids?: number[];
  overview?: string;
  popularity?: number;
}

interface RawPerson {
  id: number;
  name: string;
  adult?: boolean;
  profile_path?: string | null;
  known_for?: { title?: string; name?: string; vote_count?: number; adult?: boolean }[];
}

interface RawService {
  provider_id: number;
  provider_name: string;
  logo_path: string | null;
  display_priorities?: Record<string, number>;
}

interface RawDetail extends RawTitle {
  tagline?: string;
  runtime?: number | null;
  images?: { logos?: { file_path: string; iso_639_1?: string | null }[] };
  credits?: {
    cast?: { id: number; name: string; character?: string; profile_path?: string | null }[];
    crew?: { name: string; job?: string }[];
  };
  "watch/providers"?: {
    results?: Record<string, Partial<Record<"flatrate" | "free" | "ads" | "rent" | "buy", RawService[]>>>;
  };
}

/** A title plus the overview, which only the one-liner fallback needs. */
type Base = HomeTitle & { overview: string };

function toBase(raw: RawTitle, forced?: "movie" | "tv"): Base {
  const mediaType = forced ?? (raw.media_type === "tv" ? "tv" : "movie");
  const title = (mediaType === "movie" ? raw.title : raw.name) ?? raw.title ?? raw.name ?? "";
  const names = mediaType === "movie" ? MOVIE_GENRES : TV_GENRES;
  return {
    id: raw.id,
    mediaType,
    title,
    href: getMediaPath(mediaType === "movie" ? "movie" : "series", raw.id, title),
    posterPath: raw.poster_path ?? null,
    backdropPath: raw.backdrop_path ?? null,
    date: (mediaType === "movie" ? raw.release_date : raw.first_air_date) ?? "",
    rating: raw.vote_average ?? 0,
    votes: raw.vote_count ?? 0,
    genres: (raw.genre_ids ?? []).map((id) => names[id]).filter((g): g is string => !!g),
    overview: raw.overview ?? "",
  };
}

function toTitle(base: Base, oneLiner?: string | null): HomeTitle {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { overview, ...title } = base;
  return oneLiner ? { ...title, oneLiner } : title;
}

/** How long any one call may hold the page before its section gives up on it. */
const CALL_DEADLINE_MS = 6000;

/**
 * The call's result, or `fallback` when it fails OR takes longer than the
 * deadline: one stalled request empties its own section and nothing else. The
 * stalled request is not cancelled (a later rejection is still handled by the
 * race), it is just no longer waited for.
 */
async function safe<T>(promise: Promise<T>, fallback: T, ms: number = CALL_DEADLINE_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms);
  });
  try {
    return await Promise.race([promise, deadline]);
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

function rows(response: { results: unknown[] }): RawTitle[] {
  return response.results as RawTitle[];
}

const EMPTY = { results: [] as unknown[] };

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Resold copies of a service ("HBO Max Amazon Channel", "Netflix Standard with Ads") are noise. */
function isResoldService(name: string): boolean {
  return /Channel|with Ads/i.test(name);
}

function services(lists: (RawService[] | undefined)[], max: number): HomeService[] {
  const seen = new Set<number>();
  const out: HomeService[] = [];
  for (const list of lists) {
    for (const p of list ?? []) {
      if (isResoldService(p.provider_name) || seen.has(p.provider_id)) continue;
      seen.add(p.provider_id);
      out.push({ id: p.provider_id, name: p.provider_name, logoPath: p.logo_path });
    }
  }
  return out.slice(0, max);
}

function firstSentence(text: string): string {
  const cut = /^.{20,160}?[.!?](?=\s|$)/.exec(text)?.[0] ?? text.slice(0, 140);
  return cut.trim();
}

/** What the ratings read returns per film (the fields `combineRatings` takes). */
interface RatingsDoc {
  id: number;
  googleData?: Parameters<typeof combineRatings>[0];
  external_data?: Parameters<typeof combineRatings>[1];
}

type RatingsById = ReadonlyMap<number, RatingsDoc>;

function ratingsOf(base: Base, docs: RatingsById): ExternalRating[] {
  const doc = docs.get(base.id);
  return combineRatings(doc?.googleData, doc?.external_data, base.rating, base.votes, base.id, "movie").map(
    (r) => ({
      name: r.label,
      rating: r.score.toString(),
      link: r.link,
      certified: r.certified,
      sentiment: r.sentiment,
    })
  );
}

async function seriesLogo(id: number): Promise<string | null> {
  const images = await safe(getSeriesImages(id), null);
  const logos = images?.logos ?? [];
  return (logos.find((l) => l.iso_639_1 === "en") ?? logos[0])?.file_path ?? null;
}

/**
 * A film's TMDB detail (images, credits, where to watch), requested once per id
 * per render even when the film sits in several sections. Needs nothing from
 * the database, so it starts as soon as the film is known.
 */
function detailLoader(): (id: number) => Promise<RawDetail | null> {
  const started = new Map<number, Promise<RawDetail | null>>();
  return (id) => {
    let p = started.get(id);
    if (!p) {
      p = safe(
        fetchFromTMDB<RawDetail>(`/movie/${id}`, {
          params: {
            append_to_response: "images,credits,watch/providers",
            include_image_language: "en,null",
          },
          cacheNamespace: "movie",
          cacheTTL: CACHE_DURATIONS.movie,
        }),
        null
      );
      started.set(id, p);
    }
    return p;
  };
}

/** The card's film: its detail plus our one-liner and the ratings, merged once both are in. */
function movieFeature(
  base: Base,
  detail: RawDetail | null,
  hooks: TitleHooks,
  ratings: RatingsById
): HomeFeature {
  const offers = detail?.["watch/providers"]?.results?.[REGION];
  const logos = detail?.images?.logos ?? [];
  const logo = logos.find((l) => l.iso_639_1 === "en") ?? logos[0];
  const hook = hookFor(hooks, { id: base.id, mediaType: "movie" });
  return {
    ...toTitle(base),
    oneLiner:
      hook ?? (detail?.tagline?.trim() || firstSentence(base.overview || detail?.overview || "")),
    runtime: detail?.runtime ?? null,
    logoPath: logo?.file_path ?? null,
    director: detail?.credits?.crew?.find((c) => c.job === "Director")?.name ?? "",
    cast: (detail?.credits?.cast ?? []).slice(0, 4).map((c) => ({
      id: c.id,
      name: c.name,
      character: c.character ?? "",
      href: getMediaPath("person", c.id, c.name),
      profilePath: c.profile_path ?? null,
    })),
    streaming: services([offers?.flatrate, offers?.free, offers?.ads], 3),
    rentOrBuy: services([offers?.rent, offers?.buy], 3),
    ratings: ratingsOf(base, ratings),
  };
}

/**
 * The pool OUR PICKS draw from (tonight's pick, Streaming now, and the signed-in
 * top-up): popular films on a subscription service in the render country, with
 * nothing poorly rated (the final floor is `goodEnoughPick`). Page 1 feeds the
 * cached page; deeper pages feed `getPickTopUp`.
 */
function streamablePage(page: number) {
  return discoverMovies({
    with_watch_monetization_types: "flatrate",
    watch_region: REGION,
    sort_by: "popularity.desc",
    "vote_average.gte": "6",
    "vote_count.gte": String(PICK_FLOOR.minVotes),
    ...(page > 1 ? { page: String(page) } : {}),
  });
}

const ANNIVERSARY_YEARS = [10, 20, 25, 30, 40, 50];

export async function getHomeRowsData(): Promise<HomeRowsData> {
  const today = new Date();
  const todayStr = isoDay(today);

  // Every request starts as soon as its inputs exist. Round one: the lists, and
  // the anniversary lists, which depend on nothing.
  const allP = safe(getTrendingAll("week"), EMPTY);
  const moviesP = safe(getTrendingMovies("week"), EMPTY);
  const tvP = safe(getTrendingTV("week"), EMPTY);
  const nowPlayingP = safe(getNowPlayingMovies(1, REGION), EMPTY);
  const upcomingP = safe(
    discoverMovies({
      "primary_release_date.gte": todayStr,
      sort_by: "popularity.desc",
      "vote_count.gte": "0",
    }),
    EMPTY
  );
  const peopleP = safe(getTrendingPeople("week"), EMPTY);
  const streamableP = safe(streamablePage(1), EMPTY);
  const serviceListP = safe(
    fetchFromTMDB<{ results: RawService[] }>("/watch/providers/movie", {
      params: { watch_region: REGION },
      cacheNamespace: "discover",
    }),
    { results: [] }
  );
  const anniversaryP = Promise.all(
    ANNIVERSARY_YEARS.map(async (years): Promise<HomeAnniversary[]> => {
      const from = new Date(today);
      from.setFullYear(from.getFullYear() - years);
      from.setDate(from.getDate() - 3);
      const to = new Date(today);
      to.setFullYear(to.getFullYear() - years);
      to.setDate(to.getDate() + 10);
      const res = await safe(
        discoverMovies({
          "primary_release_date.gte": isoDay(from),
          "primary_release_date.lte": isoDay(to),
          sort_by: "vote_count.desc",
          "vote_count.gte": "300",
        }),
        EMPTY
      );
      return rows(res)
        .filter((r) => r.backdrop_path)
        .slice(0, 2)
        .map((r) => ({ ...toTitle(toBase(r, "movie")), years }));
    })
  );

  // Chained straight off the one list each needs.
  const seriesBasesP = tvP.then((tv) =>
    rows(tv)
      .filter((r) => r.backdrop_path)
      .slice(0, 12)
      .map((r) => toBase(r, "tv"))
  );
  const seriesLogosP = seriesBasesP.then((bases) => Promise.all(bases.map((t) => seriesLogo(t.id))));
  const justAddedP = serviceListP.then((serviceList) => {
    // The services the render country uses most, in TMDB's own display order.
    const topServices = serviceList.results
      .filter((s) => !isResoldService(s.provider_name))
      .sort(
        (a, b) =>
          (a.display_priorities?.[REGION] ?? Number.MAX_SAFE_INTEGER) -
          (b.display_priorities?.[REGION] ?? Number.MAX_SAFE_INTEGER)
      )
      .slice(0, 5);
    return Promise.all(
      topServices.map(async (s): Promise<HomeServiceList> => {
        const res = await safe(
          discoverMovies({
            with_watch_providers: String(s.provider_id),
            watch_region: REGION,
            with_watch_monetization_types: "flatrate",
            sort_by: "primary_release_date.desc",
            "primary_release_date.lte": todayStr,
            "vote_count.gte": "20",
          }),
          EMPTY
        );
        // Up to eight over the floor: the list shows five, and a viewer's
        // watched or disliked films are left out on their screen.
        return {
          service: { id: s.provider_id, name: s.provider_name, logoPath: s.logo_path },
          items: floorJustAdded(rows(res).map((r) => toTitle(toBase(r, "movie")))).slice(0, JUST_ADDED_SEND),
        };
      })
    );
  });
  // Trailers: the existing picker (one official trailer per trending film).
  const trailerRowsP = moviesP.then((movies) =>
    safe(
      getTrendingTrailers(
        10,
        rows(movies)
          .slice(0, 20)
          .map((r) => ({
            id: r.id,
            title: r.title ?? "",
            poster_path: r.poster_path ?? null,
            backdrop_path: r.backdrop_path ?? null,
            vote_average: r.vote_average ?? 0,
            vote_count: r.vote_count ?? 0,
            release_date: r.release_date ?? "",
            popularity: r.popularity ?? 0,
            adult: false,
            genre_ids: r.genre_ids ?? [],
            genres: [],
            media_type: "movie" as const,
          }))
      ),
      []
    )
  );

  const [movies, nowPlayingRaw, streamableRaw] = await Promise.all([moviesP, nowPlayingP, streamableP]);
  const trendingMovieBases = rows(movies)
    .filter((r) => r.backdrop_path && r.poster_path && r.overview)
    .slice(0, 10)
    .map((r) => toBase(r, "movie"));
  // The whole page TMDB gives (20): the pick card's five plus up to 16 for the
  // row, which shows ten, so a viewer's watched or disliked films can drop out.
  const streamableBases = rows(streamableRaw)
    .filter((r) => r.backdrop_path && r.poster_path && r.overview)
    .map((r) => toBase(r, "movie"));
  const theaterBases = rows(nowPlayingRaw)
    .filter((r) => r.backdrop_path && r.poster_path)
    .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
    .slice(0, 1 + THEATER_TILES)
    .map((r) => toBase(r, "movie"));

  // The TMDB details need nothing from the database: start them now.
  const detail = detailLoader();
  for (const t of [...trendingMovieBases, ...streamableBases, ...theaterBases.slice(0, 1)]) void detail(t.id);

  // Two TMDB entries can list the same YouTube trailer (a duplicate title, or a
  // shared teaser): show each video once. It also keys the queue (Dec 3 2026: a
  // duplicate key on the home page).
  const trailerRows = (await trailerRowsP).filter(
    (t, i, all) => all.findIndex((o) => o.youtubeKey === t.youtubeKey) === i
  );
  const knownMovies = new Map(rows(movies).map((r) => [r.id, toBase(r, "movie")]));
  const trailerBases = trailerRows.map(
    (t): Base =>
      knownMovies.get(t.tmdbId) ?? {
        id: t.tmdbId,
        mediaType: "movie",
        title: t.title,
        href: getMediaPath("movie", t.tmdbId, t.title),
        posterPath: t.posterPath,
        backdropPath: t.backdropPath,
        date: t.releaseDate,
        rating: t.rating,
        votes: 0,
        genres: [],
        overview: "",
      }
  );
  for (const t of trailerBases) void detail(t.id);

  const featureBases = [...trendingMovieBases, ...streamableBases, ...theaterBases.slice(0, 1), ...trailerBases];
  const movieIds = [...new Set(featureBases.map((t) => t.id))];
  const seriesBases = await seriesBasesP;

  // One read for every one-liner (53 titles at most), one for the ratings,
  // while the details above are in flight.
  const [hooks, ratingDocs] = await Promise.all([
    safe(
      getTitleHooks([
        ...movieIds.map((id) => ({ id, mediaType: "movie" as const })),
        ...seriesBases.map((t) => ({ id: t.id, mediaType: "series" as const })),
      ]),
      NO_HOOKS
    ),
    safe(getCachedMovieRatingsBatch(movieIds) as Promise<RatingsDoc[]>, []),
  ]);
  const ratings: RatingsById = new Map(ratingDocs.map((doc) => [doc.id, doc]));
  const features = (bases: Base[]) =>
    Promise.all(bases.map(async (t) => movieFeature(t, await detail(t.id), hooks, ratings)));

  const [
    all,
    upcomingRaw,
    peopleRaw,
    trailerFeatures,
    seriesLogos,
    trendingFilms,
    streamable,
    theaterLead,
    justAddedAll,
    anniversaryGroups,
  ] = await Promise.all([
    allP,
    upcomingP,
    peopleP,
    features(trailerBases),
    seriesLogosP,
    features(trendingMovieBases),
    features(streamableBases),
    theaterBases[0]
      ? detail(theaterBases[0].id).then((d) => movieFeature(theaterBases[0], d, hooks, ratings))
      : Promise.resolve(null),
    justAddedP,
    anniversaryP,
  ]);

  const topTen = rows(all)
    .filter((r) => (r.media_type === "movie" || r.media_type === "tv") && r.poster_path)
    .slice(0, 10)
    .map((r) => toTitle(toBase(r)));

  const upcoming = rows(upcomingRaw)
    .filter((r) => r.poster_path && (r.release_date ?? "") > todayStr && (r.popularity ?? 0) >= 3)
    .map((r) => toTitle(toBase(r, "movie")))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 18);

  // TMDB's trending people mix in adult-film performers that its own `adult`
  // flag misses: keep only people known for at least one widely seen title.
  const people: HomePerson[] = (peopleRaw.results as RawPerson[])
    .filter(
      (p) =>
        p.profile_path &&
        !p.adult &&
        (p.known_for ?? []).every((k) => !k.adult) &&
        (p.known_for ?? []).some((k) => (k.vote_count ?? 0) >= 1500)
    )
    .slice(0, 16)
    .map((p) => ({
      id: p.id,
      name: p.name,
      href: getMediaPath("person", p.id, p.name),
      profilePath: p.profile_path ?? null,
      knownFor: (p.known_for ?? [])
        .map((k) => k.title ?? k.name ?? "")
        .filter(Boolean)
        .slice(0, 2),
    }));

  const trailers: HomeTrailer[] = trailerRows.map((t, i) => ({
    ...trailerFeatures[i],
    youtubeKey: t.youtubeKey,
    trailerType: t.trailerType,
    trailerTitle: t.trailerTitle,
    publishedAt: t.publishedAt,
  }));

  // The same pick for everyone, all day: index by day of the year. The card also
  // gets four alternates ("Also tonight" on wide screens). A signed-in viewer
  // sees only the ones they have not seen, topped up client side when short.
  const dayOfYear = Math.floor((today.getTime() - Date.UTC(today.getUTCFullYear(), 0, 0)) / 864e5);
  // Our picks: only films over the quality floor (TMDB, plus IMDb and Rotten
  // Tomatoes where we hold them). Fact lists are not filtered.
  const goodStreamable = streamable.filter(goodEnoughPick);
  const candidates = pickCandidates(goodStreamable, dayOfYear);
  const pick = candidates[0] ?? trendingFilms[0] ?? null;
  const candidateIds = new Set(candidates.map((t) => t.id));

  return {
    day: todayString(today),
    pick,
    pickAlternates: candidates.slice(1),
    topTen,
    trailers,
    trendingSeries: seriesBases.map((t, i) => ({
      ...toTitle(t, hookFor(hooks, { id: t.id, mediaType: "series" })),
      logoPath: seriesLogos[i],
    })),
    theaterLead,
    theaterRest: theaterBases.slice(1).map((t) => toTitle(t)),
    // The pick card's films are not repeated in the row.
    streamable: goodStreamable.filter((t) => !candidateIds.has(t.id)).slice(0, STREAMING_SEND),
    justAdded: justAddedAll.filter((s) => s.items.length >= JUST_ADDED_MIN).slice(0, 3),
    upcoming,
    trendingFilms,
    people,
    anniversaries: anniversaryGroups.flat(),
  };
}

/** The deeper pages of the picks pool a top-up may read (each one cached TMDB list call). */
export const TOP_UP_PAGES = [2, 3, 4] as const;
/** Films whose details a top-up fetches beyond the count asked, for the ones the floor drops. */
const TOP_UP_MARGIN = 4;

/**
 * More of OUR PICKS for a signed-in viewer who has seen most of the cached ones
 * (`src/server/actions/home-picks.ts`). From the same pool, pages 2 to 4, minus
 * `exclude` (what the viewer has watched or disliked, and what the page already
 * shows), over the same floor. Bounded: 3 cached list calls, at most
 * `count + 4` cached detail calls, the same two read-only database reads as the
 * page. No AI, no writes. `null` when the pool could not be read at all (a
 * failure, which the client retries); `[]` only when nothing unseen is left.
 */
export async function getPickTopUp(exclude: ReadonlySet<number>, count: number): Promise<HomeFeature[] | null> {
  const lists = await Promise.all(TOP_UP_PAGES.map((page) => safe(streamablePage(page), EMPTY)));
  // Every list came back empty: TMDB failed or stalled, which is NOT "nothing left".
  if (lists.every((l) => l.results.length === 0)) return null;
  const seen = new Set<number>();
  const bases = lists
    .flatMap(rows)
    .filter((r) => r.backdrop_path && r.poster_path && r.overview && !exclude.has(r.id))
    .filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)))
    .slice(0, count + TOP_UP_MARGIN)
    .map((r) => toBase(r, "movie"));
  if (bases.length === 0) return [];
  const detail = detailLoader();
  for (const t of bases) void detail(t.id);
  const ids = bases.map((t) => t.id);
  const [hooks, ratingDocs] = await Promise.all([
    safe(getTitleHooks(ids.map((id) => ({ id, mediaType: "movie" as const }))), NO_HOOKS),
    safe(getCachedMovieRatingsBatch(ids) as Promise<RatingsDoc[]>, []),
  ]);
  const ratings: RatingsById = new Map(ratingDocs.map((doc) => [doc.id, doc]));
  const features = await Promise.all(bases.map(async (t) => movieFeature(t, await detail(t.id), hooks, ratings)));
  return features.filter(goodEnoughPick).slice(0, count);
}
