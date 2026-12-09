import "server-only";

import { z } from "zod";
import { CACHE_DURATIONS } from "@/lib/constants";
import { dataLogger } from "@/lib/logger";
import type { ScienceUniverse } from "@/lib/universes";
import { getMediaPath } from "@/lib/utils";
import { fetchFromTMDB } from "@/server/services/tmdb";

/**
 * One film's figures and credits for a science page (the Interstellar page).
 *
 * ONE TMDB call, and it is the SAME call `hydrateEntries` makes for the page's
 * entry (endpoint, params, namespace and TTL all equal, so the same cache key):
 * `assertUniverseData` fills the cache and this reads it. Never throws: a failed
 * call returns null and the guard has already refused to render without data.
 */

const personSchema = z.object({
  id: z.number(),
  name: z.string(),
  profile_path: z.string().nullable().optional(),
});

const filmSchema = z.object({
  id: z.number(),
  title: z.string(),
  release_date: z.string().nullable().optional(),
  runtime: z.number().nullable().optional(),
  poster_path: z.string().nullable().optional(),
  backdrop_path: z.string().nullable().optional(),
  vote_average: z.number().optional(),
  vote_count: z.number().optional(),
  budget: z.number().optional(),
  revenue: z.number().optional(),
  tagline: z.string().nullable().optional(),
  credits: z
    .object({
      cast: z.array(personSchema.extend({ character: z.string().nullable().optional() })),
      crew: z.array(personSchema.extend({ job: z.string() })),
    })
    .optional(),
});

export interface FilmPerson {
  id: number;
  name: string;
  href: string;
  profilePath: string | null;
  /** The character (cast) or the curated role line (makers). */
  role: string;
}

export interface FilmData {
  title: string;
  href: string;
  releaseDate: string | null;
  runtime: number | null;
  posterPath: string | null;
  backdropPath: string | null;
  /** TMDB score, only with enough votes to mean something. */
  score: number | null;
  voteCount: number;
  budget: number | null;
  revenue: number | null;
  makers: FilmPerson[];
  cast: FilmPerson[];
}

const MIN_VOTES_FOR_SCORE = 50;
const CAST_SHOWN = 12;

function person(id: number, name: string, profilePath: string | null | undefined, role: string): FilmPerson {
  return { id, name, href: getMediaPath("person", id, name), profilePath: profilePath ?? null, role };
}

/** Drops "(voice)" style suffixes TMDB adds to a character, keeps the rest. */
function characterName(raw: string | null | undefined): string {
  return (raw ?? "").trim();
}

export async function getFilmData(universe: ScienceUniverse): Promise<FilmData | null> {
  try {
    const raw = await fetchFromTMDB<unknown>(`/movie/${universe.film.tmdbId}`, {
      // Keep these EXACTLY as hydrate.ts sends them: same cache key, no extra call.
      params: { append_to_response: "credits,watch/providers" },
      cacheNamespace: "movie",
      cacheTTL: CACHE_DURATIONS.person,
    });
    const film = filmSchema.parse(raw);
    const crew = film.credits?.crew ?? [];
    const makers = universe.makers.flatMap((maker) => {
      const credit =
        crew.find((c) => c.name === maker.name && c.job === maker.job) ??
        crew.find((c) => c.name === maker.name);
      return credit ? [person(credit.id, credit.name, credit.profile_path, maker.role)] : [];
    });
    const cast = (film.credits?.cast ?? [])
      .slice(0, CAST_SHOWN)
      .map((c) => person(c.id, c.name, c.profile_path, characterName(c.character)));
    const votes = film.vote_count ?? 0;
    return {
      title: film.title,
      href: getMediaPath("movie", film.id, film.title),
      releaseDate: film.release_date || null,
      runtime: film.runtime && film.runtime > 0 ? film.runtime : null,
      posterPath: film.poster_path ?? null,
      backdropPath: film.backdrop_path ?? null,
      score: votes >= MIN_VOTES_FOR_SCORE ? (film.vote_average ?? null) : null,
      voteCount: votes,
      budget: film.budget && film.budget > 0 ? film.budget : null,
      revenue: film.revenue && film.revenue > 0 ? film.revenue : null,
      makers,
      cast,
    };
  } catch (error: unknown) {
    dataLogger.warn(
      { event: "science_film_unavailable", slug: universe.slug, error: error instanceof Error ? error.message : String(error) },
      "science page film data unavailable"
    );
    return null;
  }
}
