import "server-only";

import pLimit from "p-limit";
import { z } from "zod";
import { CACHE_DURATIONS } from "@/lib/constants";
import { getMediaPath } from "@/lib/utils";
import type { Universe, UniverseEntry } from "@/lib/universes";
import { fetchFromTMDB } from "@/server/services/tmdb";

/**
 * SPIKE: hydrates curated universe entries from TMDB (cached by cache-service).
 * A production version reads Postgres instead, which adds the four rating
 * sources and the JustWatch deep links this spike cannot reach locally.
 */

export const WATCH_COUNTRIES = ["US", "IN", "GB"] as const;
export type WatchCountry = (typeof WATCH_COUNTRIES)[number];

const providerSchema = z.object({
  provider_id: z.number(),
  provider_name: z.string(),
  logo_path: z.string().nullable().optional(),
});

const countryProvidersSchema = z.object({
  flatrate: z.array(providerSchema).optional(),
  rent: z.array(providerSchema).optional(),
  buy: z.array(providerSchema).optional(),
});

const providersSchema = z
  .object({ results: z.record(z.string(), countryProvidersSchema).optional() })
  .optional();

const movieSchema = z.object({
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
  credits: z
    .object({
      cast: z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          character: z.string().nullable().optional(),
          profile_path: z.string().nullable().optional(),
        })
      ),
    })
    .optional(),
  "watch/providers": providersSchema,
});

const seriesSchema = z.object({
  id: z.number(),
  name: z.string(),
  first_air_date: z.string().nullable().optional(),
  number_of_seasons: z.number().nullable().optional(),
  number_of_episodes: z.number().nullable().optional(),
  poster_path: z.string().nullable().optional(),
  backdrop_path: z.string().nullable().optional(),
  vote_average: z.number().optional(),
  vote_count: z.number().optional(),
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
  "watch/providers": providersSchema,
});

const personSchema = z.object({
  id: z.number(),
  name: z.string(),
  profile_path: z.string().nullable().optional(),
});

export interface WatchProvider {
  id: number;
  name: string;
  logoPath: string | null;
}

export interface CastMember {
  id: number;
  name: string;
  character: string | null;
  profilePath: string | null;
}

export interface HydratedEntry extends UniverseEntry {
  href: string;
  /** TMDB title when it answered, else the curated one. */
  displayTitle: string;
  releaseDate: string | null;
  /** Minutes; null when unknown (unreleased films). */
  runtime: number | null;
  runtimeIsApprox: boolean;
  seasons: number | null;
  posterPath: string | null;
  backdropPath: string | null;
  /** TMDB score 0–10; null below the vote floor or before release. */
  score: number | null;
  /** Films only, US dollars as reported to TMDB; null when not reported. */
  budget: number | null;
  revenue: number | null;
  cast: CastMember[];
  stream: Record<WatchCountry, WatchProvider[]>;
  rentOrBuy: Record<WatchCountry, WatchProvider[]>;
}

export interface CrossoverPerson {
  id: number;
  name: string;
  href: string;
  profilePath: string | null;
  entryKeys: string[];
}

export interface HydratedPerson {
  id: number;
  name: string;
  href: string;
  profilePath: string | null;
}

const MIN_VOTES_FOR_SCORE = 50;
const CAST_DEPTH = 40;

function emptyByCountry(): Record<WatchCountry, WatchProvider[]> {
  return { US: [], IN: [], GB: [] };
}

function toProviders(list: z.infer<typeof providerSchema>[] | undefined): WatchProvider[] {
  return (list ?? []).map((p) => ({
    id: p.provider_id,
    name: p.provider_name,
    logoPath: p.logo_path ?? null,
  }));
}

function dedupeProviders(list: WatchProvider[]): WatchProvider[] {
  const seen = new Set<number>();
  return list.filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)));
}

function fallbackEntry(entry: UniverseEntry): HydratedEntry {
  return {
    ...entry,
    href: getMediaPath(entry.mediaType, entry.tmdbId, entry.title),
    displayTitle: entry.title,
    releaseDate: null,
    runtime: entry.runtimeMinutes ?? null,
    runtimeIsApprox: entry.runtimeMinutes != null,
    seasons: null,
    posterPath: null,
    backdropPath: null,
    score: null,
    budget: null,
    revenue: null,
    cast: [],
    stream: emptyByCountry(),
    rentOrBuy: emptyByCountry(),
  };
}

async function hydrateEntry(entry: UniverseEntry): Promise<HydratedEntry> {
  const base = fallbackEntry(entry);
  try {
    const isMovie = entry.mediaType === "movie";
    const raw = await fetchFromTMDB<unknown>(`/${isMovie ? "movie" : "tv"}/${entry.tmdbId}`, {
      params: {
        append_to_response: isMovie ? "credits,watch/providers" : "aggregate_credits,watch/providers",
      },
      cacheNamespace: isMovie ? "movie" : "series",
      cacheTTL: CACHE_DURATIONS.person,
    });

    const stream = emptyByCountry();
    const rentOrBuy = emptyByCountry();
    const fillProviders = (providers: z.infer<typeof providersSchema>) => {
      for (const country of WATCH_COUNTRIES) {
        const row = providers?.results?.[country];
        stream[country] = toProviders(row?.flatrate);
        rentOrBuy[country] = dedupeProviders([...toProviders(row?.rent), ...toProviders(row?.buy)]);
      }
    };

    if (isMovie) {
      const movie = movieSchema.parse(raw);
      fillProviders(movie["watch/providers"]);
      return {
        ...base,
        href: getMediaPath("movie", movie.id, movie.title),
        displayTitle: movie.title,
        releaseDate: movie.release_date || null,
        runtime: movie.runtime && movie.runtime > 0 ? movie.runtime : null,
        runtimeIsApprox: false,
        posterPath: movie.poster_path ?? null,
        backdropPath: movie.backdrop_path ?? null,
        score:
          (movie.vote_count ?? 0) >= MIN_VOTES_FOR_SCORE ? (movie.vote_average ?? null) : null,
        budget: movie.budget && movie.budget > 0 ? movie.budget : null,
        revenue: movie.revenue && movie.revenue > 0 ? movie.revenue : null,
        cast: (movie.credits?.cast ?? []).slice(0, CAST_DEPTH).map((c) => ({
          id: c.id,
          name: c.name,
          character: c.character ?? null,
          profilePath: c.profile_path ?? null,
        })),
        stream,
        rentOrBuy,
      };
    }

    const series = seriesSchema.parse(raw);
    fillProviders(series["watch/providers"]);
    return {
      ...base,
      href: getMediaPath("series", series.id, series.name),
      displayTitle: series.name,
      releaseDate: series.first_air_date || null,
      seasons: series.number_of_seasons ?? null,
      posterPath: series.poster_path ?? null,
      backdropPath: series.backdrop_path ?? null,
      score:
        (series.vote_count ?? 0) >= MIN_VOTES_FOR_SCORE ? (series.vote_average ?? null) : null,
      cast: (series.aggregate_credits?.cast ?? []).slice(0, CAST_DEPTH).map((c) => ({
        id: c.id,
        name: c.name,
        character: c.roles?.[0]?.character ?? null,
        profilePath: c.profile_path ?? null,
      })),
      stream,
      rentOrBuy,
    };
  } catch {
    // A page with curated titles and no artwork beats a failed render.
    return base;
  }
}

export async function hydrateEntries(universe: Universe): Promise<HydratedEntry[]> {
  const limit = pLimit(4);
  return Promise.all(universe.entries.map((entry) => limit(() => hydrateEntry(entry))));
}

const imagesSchema = z.object({
  backdrops: z.array(z.object({ file_path: z.string() })).optional(),
});

/**
 * Resolves "the Nth backdrop of this entry" to a TMDB file path. Index 0 is the
 * entry's own backdrop (no extra call); higher indexes read the images endpoint.
 */
export async function resolveStills(
  entries: HydratedEntry[],
  wanted: { entryKey: string; index: number }[]
): Promise<Map<string, string | null>> {
  const byKey = new Map(entries.map((entry) => [entry.key, entry]));
  const needImages = [...new Set(wanted.filter((w) => w.index > 0).map((w) => w.entryKey))];
  const limit = pLimit(4);
  const galleries = new Map<string, string[]>();
  await Promise.all(
    needImages.map((key) =>
      limit(async () => {
        const entry = byKey.get(key);
        if (!entry) return;
        try {
          const raw = await fetchFromTMDB<unknown>(
            `/${entry.mediaType === "movie" ? "movie" : "tv"}/${entry.tmdbId}/images`,
            {
              // textless stills only: a title baked into the art fights the type on top
              params: { include_image_language: "null" },
              cacheNamespace: "images",
              cacheTTL: CACHE_DURATIONS.person,
            }
          );
          const parsed = imagesSchema.parse(raw);
          galleries.set(key, (parsed.backdrops ?? []).map((b) => b.file_path));
        } catch {
          galleries.set(key, []);
        }
      })
    )
  );

  const stills = new Map<string, string | null>();
  for (const { entryKey, index } of wanted) {
    const entry = byKey.get(entryKey);
    const own = entry?.backdropPath ?? null;
    const others = (galleries.get(entryKey) ?? []).filter((path) => path !== own);
    stills.set(`${entryKey}:${index}`, index === 0 ? own : (others[index - 1] ?? own));
  }
  return stills;
}

export interface RoleFace {
  personId: number;
  name: string;
  href: string;
  profilePath: string | null;
}

/**
 * Lines one character up across separate tellings of the same story: for each
 * role, the first credited cast member in each telling whose character name
 * contains one of the role's match words. Null where a telling has no such role.
 */
export function matchRoles(
  entries: HydratedEntry[],
  tellings: { label: string; entryKeys: string[] }[],
  roles: { name: string; match: string[] }[]
): { name: string; faces: (RoleFace | null)[] }[] {
  const byKey = new Map(entries.map((entry) => [entry.key, entry]));
  return roles.map((role) => ({
    name: role.name,
    faces: tellings.map((telling) => {
      for (const key of telling.entryKeys) {
        const found = byKey.get(key)?.cast.find((member) => {
          const character = (member.character ?? "").toLowerCase();
          return role.match.some((word) => character.includes(word));
        });
        if (found) {
          return {
            personId: found.id,
            name: found.name,
            href: getMediaPath("person", found.id, found.name),
            profilePath: found.profilePath,
          };
        }
      }
      return null;
    }),
  }));
}

/** People credited in two or more entries, most entries first. */
export function findCrossovers(entries: HydratedEntry[], max = 12): CrossoverPerson[] {
  const byPerson = new Map<number, CrossoverPerson & { rank: number }>();
  for (const entry of entries) {
    entry.cast.forEach((member, index) => {
      const existing = byPerson.get(member.id);
      if (existing) {
        if (!existing.entryKeys.includes(entry.key)) existing.entryKeys.push(entry.key);
        existing.rank = Math.min(existing.rank, index);
        existing.profilePath ??= member.profilePath;
      } else {
        byPerson.set(member.id, {
          id: member.id,
          name: member.name,
          href: getMediaPath("person", member.id, member.name),
          profilePath: member.profilePath,
          entryKeys: [entry.key],
          rank: index,
        });
      }
    });
  }
  return [...byPerson.values()]
    .filter((person) => person.entryKeys.length >= 2)
    .sort((a, b) => b.entryKeys.length - a.entryKeys.length || a.rank - b.rank)
    .slice(0, max)
    .map(({ rank: _rank, ...person }) => person);
}

export async function hydratePeople(
  people: { personId: number; name: string }[]
): Promise<Map<number, HydratedPerson>> {
  const limit = pLimit(4);
  const rows = await Promise.all(
    people.map((person) =>
      limit(async (): Promise<HydratedPerson> => {
        try {
          const raw = await fetchFromTMDB<unknown>(`/person/${person.personId}`, {
            cacheNamespace: "person",
            cacheTTL: CACHE_DURATIONS.person,
          });
          const parsed = personSchema.parse(raw);
          return {
            id: parsed.id,
            name: parsed.name,
            href: getMediaPath("person", parsed.id, parsed.name),
            profilePath: parsed.profile_path ?? null,
          };
        } catch {
          return {
            id: person.personId,
            name: person.name,
            href: getMediaPath("person", person.personId, person.name),
            profilePath: null,
          };
        }
      })
    )
  );
  return new Map(rows.map((row) => [row.id, row]));
}
