import "server-only";

import pLimit from "p-limit";
import { z } from "zod";
import {
  buildCharacters,
  cleanCharacter,
  type PrepCastMember,
  type PrepCharacter,
  type PrepContinuityInfo,
  type PrepCredit,
  type PrepTitle,
} from "@/components/features/universe/prep/prep-model";
import type { PrepContinuity, PrepUniverse } from "@/lib/universes";
import { getMediaPath } from "@/lib/utils";
import { fetchFromTMDB } from "@/server/services/tmdb";

/**
 * SPIKE: a release's cast as CHARACTERS. For each one: every actor who has played
 * it across the curated continuities, and what else the current actor played there.
 *
 * Calls, cold: 1 (target) + the discover pages and collections that define the
 * continuities (11 for Doomsday) + ONE per catalogue title, which returns the
 * details and the cast together (103). 115 in all for Doomsday, cached for a day.
 * A production version reads the credits tables in Postgres instead (no TMDB
 * calls on the render path).
 */

const DAY_SECONDS = 86_400;
const DOCUMENTARY = 99;
const TALK_AND_NEWS = [10763, 10767];
/** Shorter than this is a one-shot or a short, not a film you catch up on. */
const MIN_FILM_MINUTES = 60;
const MAX_DISCOVER_PAGES = 8;

const castRowSchema = z.object({
  id: z.number(),
  name: z.string(),
  character: z.string().nullable().optional(),
  profile_path: z.string().nullable().optional(),
});

const targetSchema = z.object({
  id: z.number(),
  title: z.string(),
  backdrop_path: z.string().nullable().optional(),
  credits: z.object({ cast: z.array(castRowSchema) }),
});

const listSchema = z.object({
  total_pages: z.number(),
  results: z.array(
    z.object({
      id: z.number(),
      release_date: z.string().optional(),
      first_air_date: z.string().optional(),
      genre_ids: z.array(z.number()).optional(),
    })
  ),
});

const collectionSchema = z.object({
  parts: z.array(
    z.object({
      id: z.number(),
      release_date: z.string().optional(),
      genre_ids: z.array(z.number()).optional(),
    })
  ),
});

const genresSchema = z.array(z.object({ id: z.number() })).optional();

const movieSchema = z.object({
  id: z.number(),
  title: z.string(),
  release_date: z.string().optional(),
  poster_path: z.string().nullable().optional(),
  runtime: z.number().nullable().optional(),
  genres: genresSchema,
  credits: z.object({ cast: z.array(castRowSchema) }).optional(),
});

const showSchema = z.object({
  id: z.number(),
  name: z.string(),
  first_air_date: z.string().optional(),
  poster_path: z.string().nullable().optional(),
  genres: genresSchema,
  aggregate_credits: z
    .object({
      cast: z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          profile_path: z.string().nullable().optional(),
          roles: z.array(z.object({ character: z.string().nullable().optional() })).optional(),
        })
      ),
    })
    .optional(),
});

export interface PrepData {
  backdropPath: string | null;
  continuities: PrepContinuityInfo[];
  /** In billing order. */
  characters: PrepCharacter[];
  /** Every title somebody on the page appears in. */
  titles: Record<string, PrepTitle>;
  yearRange: { from: number; to: number };
}

type Limit = ReturnType<typeof pLimit>;

/** What a list already says about a title, used to skip a call for the obvious rejects. */
interface Hint {
  date?: string;
  genreIds?: number[];
}

interface Claim {
  kind: "movie" | "tv";
  id: number;
  continuityKey: string;
  hint: Hint | null;
}

async function safeFetch(path: string, params: Record<string, string> = {}): Promise<unknown> {
  try {
    return await fetchFromTMDB<unknown>(path, {
      params,
      cacheNamespace: "discover",
      cacheTTL: DAY_SECONDS,
    });
  } catch {
    return null;
  }
}

async function discoverAll(
  kind: "movie" | "tv",
  keywordId: number,
  limit: Limit
): Promise<z.infer<typeof listSchema>["results"]> {
  const params = { with_keywords: String(keywordId), include_adult: "false" };
  const first = listSchema.safeParse(await limit(() => safeFetch(`/discover/${kind}`, params)));
  if (!first.success) return [];
  const pages = Math.min(first.data.total_pages, MAX_DISCOVER_PAGES);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, index) =>
      limit(async () => {
        const parsed = listSchema.safeParse(
          await safeFetch(`/discover/${kind}`, { ...params, page: String(index + 2) })
        );
        return parsed.success ? parsed.data.results : [];
      })
    )
  );
  return [...first.data.results, ...rest.flat()];
}

/** The titles one continuity lists, before any other continuity's claim is considered. */
async function listContinuity(continuity: PrepContinuity, limit: Limit): Promise<Claim[]> {
  const keywordIds = continuity.keywordIds ?? [];
  const [movieLists, showLists, collections] = await Promise.all([
    Promise.all(keywordIds.map((id) => discoverAll("movie", id, limit))),
    Promise.all(keywordIds.map((id) => discoverAll("tv", id, limit))),
    Promise.all(
      (continuity.collectionIds ?? []).map((id) => limit(() => safeFetch(`/collection/${id}`)))
    ),
  ]);
  const continuityKey = continuity.key;
  const claims: Claim[] = [];
  for (const item of movieLists.flat()) {
    claims.push({
      kind: "movie",
      id: item.id,
      continuityKey,
      hint: { date: item.release_date, genreIds: item.genre_ids },
    });
  }
  for (const item of showLists.flat()) {
    claims.push({
      kind: "tv",
      id: item.id,
      continuityKey,
      hint: { date: item.first_air_date, genreIds: item.genre_ids },
    });
  }
  for (const raw of collections) {
    const parsed = collectionSchema.safeParse(raw);
    for (const part of parsed.success ? parsed.data.parts : []) {
      claims.push({
        kind: "movie",
        id: part.id,
        continuityKey,
        hint: { date: part.release_date, genreIds: part.genre_ids },
      });
    }
  }
  for (const id of continuity.movieIds ?? [])
    claims.push({ kind: "movie", id, continuityKey, hint: null });
  for (const id of continuity.showIds ?? [])
    claims.push({ kind: "tv", id, continuityKey, hint: null });
  return claims;
}

function isScripted(genreIds: number[], kind: "movie" | "tv"): boolean {
  if (genreIds.includes(DOCUMENTARY)) return false;
  return kind === "movie" || !TALK_AND_NEWS.some((id) => genreIds.includes(id));
}

interface Loaded {
  title: PrepTitle;
  credits: PrepCredit[];
}

async function loadMovie(claim: Claim, cutoff: string): Promise<Loaded | null> {
  const parsed = movieSchema.safeParse(
    await safeFetch(`/movie/${claim.id}`, { append_to_response: "credits" })
  );
  if (!parsed.success) return null;
  const movie = parsed.data;
  const date = movie.release_date ?? "";
  const runtime = movie.runtime ?? 0;
  if (!date || date > cutoff) return null;
  if (
    !isScripted(
      (movie.genres ?? []).map((genre) => genre.id),
      "movie"
    )
  )
    return null;
  if (runtime > 0 && runtime < MIN_FILM_MINUTES) return null;
  const key = `movie-${movie.id}`;
  return {
    title: {
      key,
      mediaType: "movie",
      title: movie.title,
      href: getMediaPath("movie", movie.id, movie.title),
      date,
      year: Number(date.slice(0, 4)),
      posterPath: movie.poster_path ?? null,
      runtime: runtime > 0 ? runtime : null,
      continuityKey: claim.continuityKey,
    },
    credits: (movie.credits?.cast ?? []).map((row) => ({
      titleKey: key,
      personId: row.id,
      name: row.name,
      profilePath: row.profile_path ?? null,
      character: row.character ?? null,
    })),
  };
}

async function loadShow(claim: Claim, cutoff: string): Promise<Loaded | null> {
  const parsed = showSchema.safeParse(
    await safeFetch(`/tv/${claim.id}`, { append_to_response: "aggregate_credits" })
  );
  if (!parsed.success) return null;
  const show = parsed.data;
  const date = show.first_air_date ?? "";
  if (!date || date > cutoff) return null;
  if (
    !isScripted(
      (show.genres ?? []).map((genre) => genre.id),
      "tv"
    )
  )
    return null;
  const key = `tv-${show.id}`;
  return {
    title: {
      key,
      mediaType: "series",
      title: show.name,
      href: getMediaPath("series", show.id, show.name),
      date,
      year: Number(date.slice(0, 4)),
      posterPath: show.poster_path ?? null,
      runtime: null,
      continuityKey: claim.continuityKey,
    },
    // A series credit can carry several roles; each is its own credit.
    credits: (show.aggregate_credits?.cast ?? []).flatMap((row) =>
      (row.roles ?? []).map((role) => ({
        titleKey: key,
        personId: row.id,
        name: row.name,
        profilePath: row.profile_path ?? null,
        character: role.character ?? null,
      }))
    ),
  };
}

function emptyData(universe: PrepUniverse, continuities: PrepContinuityInfo[]): PrepData {
  const to = Number(universe.target.date.slice(0, 4));
  return {
    backdropPath: null,
    continuities,
    characters: [],
    titles: {},
    yearRange: { from: to - 1, to },
  };
}

export async function getPrepData(universe: PrepUniverse): Promise<PrepData> {
  const limit = pLimit(6);
  const today = new Date().toISOString().slice(0, 10);
  const cutoff = universe.target.date < today ? universe.target.date : today;

  // Without curated continuities the old single scope is one continuity.
  const continuities: PrepContinuity[] = universe.continuities ?? [
    {
      key: "main",
      label: universe.name,
      short: universe.wordmark,
      keywordIds: universe.catalogue.keywordIds,
      collectionIds: universe.catalogue.collectionIds,
    },
  ];
  const continuityInfo = continuities.map(({ key, label, short }) => ({ key, label, short }));

  const [targetRaw, lists] = await Promise.all([
    limit(() => safeFetch(`/movie/${universe.target.tmdbId}`, { append_to_response: "credits" })),
    Promise.all(continuities.map((continuity) => listContinuity(continuity, limit))),
  ]);

  const target = targetSchema.safeParse(targetRaw);
  if (!target.success) return emptyData(universe, continuityInfo);

  // A title belongs to the FIRST continuity that lists it.
  const claims = new Map<string, Claim>();
  for (const claim of lists.flat()) {
    const key = `${claim.kind}-${claim.id}`;
    if (claim.kind === "movie" && claim.id === universe.target.tmdbId) continue;
    if (!claims.has(key)) claims.set(key, claim);
  }

  // One call per title: details and cast together. Titles a list already shows
  // to be unreleased or unscripted are dropped without a call.
  const worthLoading = [...claims.values()].filter((claim) => {
    if (!claim.hint) return true;
    const { date, genreIds } = claim.hint;
    return Boolean(date) && (date ?? "") <= cutoff && isScripted(genreIds ?? [], claim.kind);
  });
  const loaded = await Promise.all(
    worthLoading.map((claim) =>
      limit(() => (claim.kind === "movie" ? loadMovie(claim, cutoff) : loadShow(claim, cutoff)))
    )
  );

  const catalogue: Record<string, PrepTitle> = {};
  const credits: PrepCredit[] = [];
  for (const entry of loaded) {
    if (!entry) continue;
    catalogue[entry.title.key] = entry.title;
    credits.push(...entry.credits);
  }

  const cast: PrepCastMember[] = target.data.credits.cast
    .flatMap((member) => {
      const character = cleanCharacter(member.character);
      return character === null
        ? []
        : [
            {
              personId: member.id,
              name: member.name,
              profilePath: member.profile_path ?? null,
              href: getMediaPath("person", member.id, member.name),
              character,
            },
          ];
    })
    .slice(0, universe.castDepth);

  const characters = buildCharacters(cast, credits, catalogue, (personId, name) =>
    getMediaPath("person", personId, name)
  );

  // Ship only the titles somebody on the page appears in.
  const titles: Record<string, PrepTitle> = {};
  const keep = (titleKey: string) => {
    const title = catalogue[titleKey];
    if (title && !titles[titleKey]) titles[titleKey] = title;
  };
  for (const character of characters) {
    for (const version of character.versions) version.appearances.forEach((a) => keep(a.titleKey));
    for (const role of character.otherRoles) role.appearances.forEach((a) => keep(a.titleKey));
  }

  const years = Object.values(titles).map((title) => title.year);
  const to = Number(universe.target.date.slice(0, 4));
  return {
    backdropPath: target.data.backdrop_path ?? null,
    continuities: continuityInfo,
    characters,
    titles,
    yearRange: { from: years.length > 0 ? Math.min(...years) : to - 1, to },
  };
}
