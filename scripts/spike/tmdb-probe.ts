/**
 * SPIKE helper (throwaway): dry-run the Doomsday prep model against TMDB, so ids
 * and character matching can be checked without the dev server. Mirrors the fetch
 * plan of src/server/services/universes/prep.ts and runs the same pure model.
 * Prints ids, titles and names only. Responses are cached on disk for the session.
 *
 * Run: npx tsx scripts/spike/tmdb-probe.ts [cacheDir] [--shows=67195,69629]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import {
  buildCharacters,
  shortRole,
  tokens,
  yearsActive,
  type PrepCastMember,
  type PrepCredit,
  type PrepTitle,
} from "../../src/components/features/universe/prep/prep-model";
import { DOOMSDAY } from "../../src/lib/universes/doomsday";

config({ quiet: true });

const KEY = process.env.TMDB_API_KEY;
if (!KEY) {
  console.error("TMDB_API_KEY is not set");
  process.exit(1);
}

const args = process.argv.slice(2);
const cacheDir = args.find((arg) => !arg.startsWith("--")) ?? null;
const extraShows = (args.find((arg) => arg.startsWith("--shows="))?.slice(8) ?? "")
  .split(",")
  .map(Number)
  .filter((id) => id > 0);
if (cacheDir) mkdirSync(cacheDir, { recursive: true });

let calls = 0;

async function tmdb(path: string, params: Record<string, string> = {}): Promise<unknown> {
  const name = `${path}?${new URLSearchParams(params).toString()}`.replace(/[^a-z0-9]+/gi, "_");
  const file = cacheDir ? join(cacheDir, `${name}.json`) : null;
  calls += 1;
  if (file && existsSync(file)) return JSON.parse(readFileSync(file, "utf8")) as unknown;
  const url = new URL(`https://api.themoviedb.org/3${path}`);
  url.searchParams.set("api_key", KEY ?? "");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { headers: { "Accept-Encoding": "identity" } });
  if (!res.ok) throw new Error(`${path} -> ${res.status}`);
  const json: unknown = await res.json();
  if (file) writeFileSync(file, JSON.stringify(json));
  return json;
}

interface ListItem {
  id: number;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  genre_ids?: number[];
}
interface CastRow {
  id: number;
  name: string;
  character?: string | null;
  profile_path?: string | null;
  roles?: { character?: string | null }[];
}
interface MovieDetail extends ListItem {
  runtime?: number | null;
  genres?: { id: number }[];
  credits?: { cast: CastRow[] };
}

async function discover(kind: "movie" | "tv", keywordId: number): Promise<ListItem[]> {
  const params = { with_keywords: String(keywordId), include_adult: "false" };
  const first = (await tmdb(`/discover/${kind}`, params)) as { total_pages: number; results: ListItem[] };
  const out = [...first.results];
  for (let page = 2; page <= Math.min(first.total_pages, 8); page += 1) {
    const next = (await tmdb(`/discover/${kind}`, { ...params, page: String(page) })) as { results: ListItem[] };
    out.push(...next.results);
  }
  return out;
}

async function main(): Promise<void> {
  const universe = DOOMSDAY;
  const today = new Date().toISOString().slice(0, 10);
  const target = (await tmdb(`/movie/${universe.target.tmdbId}`, { append_to_response: "credits" })) as MovieDetail;

  const claims = new Map<string, string>();
  const claim = (key: string, continuity: string) => {
    if (!claims.has(key)) claims.set(key, continuity);
  };
  const shows = new Map<number, ListItem>();
  // What prep.ts knows before the per-title call: it skips unreleased and unscripted titles.
  const hints = new Map<string, ListItem>();
  let listCalls = 0;
  for (const continuity of universe.continuities ?? []) {
    for (const keywordId of continuity.keywordIds ?? []) {
      for (const item of await discover("movie", keywordId)) {
        claim(`movie-${item.id}`, continuity.key);
        hints.set(`movie-${item.id}`, item);
      }
      for (const item of await discover("tv", keywordId)) {
        claim(`tv-${item.id}`, continuity.key);
        shows.set(item.id, item);
        hints.set(`tv-${item.id}`, item);
      }
    }
    for (const id of continuity.collectionIds ?? []) {
      const collection = (await tmdb(`/collection/${id}`)) as { name: string; parts: ListItem[] };
      for (const part of collection.parts) {
        claim(`movie-${part.id}`, continuity.key);
        if (!hints.has(`movie-${part.id}`)) hints.set(`movie-${part.id}`, part);
      }
    }
    for (const id of continuity.movieIds ?? []) claim(`movie-${id}`, continuity.key);
    for (const id of continuity.showIds ?? []) claim(`tv-${id}`, continuity.key);
  }
  for (const id of extraShows) claim(`tv-${id}`, "extra-shows");
  listCalls = calls;
  const titleCalls = [...claims.keys()].filter((key) => {
    if (key === `movie-${universe.target.tmdbId}`) return false;
    const hint = hints.get(key);
    if (!hint) return true;
    const date = hint.release_date ?? hint.first_air_date ?? "";
    const genres = hint.genre_ids ?? [];
    const unscripted = genres.includes(99) || (key.startsWith("tv-") && genres.some((g) => g === 10763 || g === 10767));
    return date !== "" && date <= today && !unscripted;
  }).length;
  console.log("PREP.TS COLD CALLS", listCalls, "+", titleCalls, "=", listCalls + titleCalls);

  const titles: Record<string, PrepTitle> = {};
  const credits: PrepCredit[] = [];
  const dropped: string[] = [];
  for (const [key, continuityKey] of claims) {
    const id = Number(key.split("-")[1]);
    if (key.startsWith("movie-")) {
      if (id === universe.target.tmdbId) continue;
      const movie = (await tmdb(`/movie/${id}`, { append_to_response: "credits" })) as MovieDetail;
      const date = movie.release_date ?? "";
      const runtime = movie.runtime ?? 0;
      const documentary = (movie.genres ?? []).some((genre) => genre.id === 99);
      if (!date || date > today || documentary || (runtime > 0 && runtime < 60)) {
        dropped.push(`${movie.title} (${date || "no date"}, ${runtime}m${documentary ? ", doc" : ""})`);
        continue;
      }
      titles[key] = {
        key,
        mediaType: "movie",
        title: movie.title ?? "",
        href: "",
        date,
        year: Number(date.slice(0, 4)),
        posterPath: null,
        runtime: runtime > 0 ? runtime : null,
        continuityKey,
      };
      for (const row of movie.credits?.cast ?? []) {
        credits.push({ titleKey: key, personId: row.id, name: row.name, profilePath: null, character: row.character ?? null });
      }
    } else {
      const listed = shows.get(id) ?? ((await tmdb(`/tv/${id}`)) as ListItem);
      const date = listed.first_air_date ?? "";
      const genres = listed.genre_ids ?? (listed as MovieDetail).genres?.map((genre) => genre.id) ?? [];
      if (!date || date > today || genres.some((genre) => [99, 10763, 10767].includes(genre))) {
        dropped.push(`${listed.name} (${date || "no date"}, series)`);
        continue;
      }
      titles[key] = {
        key,
        mediaType: "series",
        title: listed.name ?? "",
        href: "",
        date,
        year: Number(date.slice(0, 4)),
        posterPath: null,
        runtime: null,
        continuityKey,
      };
      const aggregate = (await tmdb(`/tv/${id}/aggregate_credits`)) as { cast: CastRow[] };
      for (const row of aggregate.cast) {
        for (const role of row.roles ?? []) {
          credits.push({ titleKey: key, personId: row.id, name: row.name, profilePath: null, character: role.character ?? null });
        }
      }
    }
  }

  const cast: PrepCastMember[] = (target.credits?.cast ?? [])
    .filter((row) => (row.character ?? "").trim().length > 0)
    .slice(0, universe.castDepth)
    .map((row) => ({
      personId: row.id,
      name: row.name,
      profilePath: null,
      href: "",
      character: (row.character ?? "").replace(/\s+/g, " ").trim(),
    }));

  const perContinuity = new Map<string, number>();
  for (const title of Object.values(titles)) {
    perContinuity.set(title.continuityKey, (perContinuity.get(title.continuityKey) ?? 0) + 1);
  }
  console.log("CALLS", calls, "TITLES", Object.keys(titles).length, JSON.stringify([...perContinuity]));
  console.log("DROPPED", dropped.join(" | "));
  console.log("CREDITS", credits.length);

  const characters = buildCharacters(cast, credits, titles, () => "");
  for (const character of characters) {
    console.log(`\n== ${shortRole(character.character)} [${character.aliases.join(" | ")}]`);
    for (const version of character.versions) {
      const credited = [...new Set(version.appearances.map((a) => a.character))].slice(0, 3).join(" ; ");
      console.log(
        `   ${version.isDoomsdayActor ? "*" : " "} ${version.name} ${yearsActive(version.appearances, titles) ?? "none"} x${version.appearances.length}` +
          ` ${version.voiceOnly ? "VOICE " : ""}${version.ageVariant ? "AGE " : ""}${version.variantName ? "<" + version.variantName + "> " : ""}[${version.continuityKeys.join(",")}] ${credited}`
      );
    }
    for (const role of character.otherRoles) {
      console.log(
        `   + other: ${role.character} ${yearsActive(role.appearances, titles) ?? ""} x${role.appearances.length} [${role.continuityKeys.join(",")}]` +
          `${role.sameAs ? ` sameAs ${role.sameAs}` : ""} :: ${role.appearances.map((a) => titles[a.titleKey]?.title).join(", ")}`
      );
    }
    // Credits that mention an alias somewhere but do not end with it: review by hand.
    const phrases = character.aliases;
    const near = new Set<string>();
    for (const credit of credits) {
      const text = credit.character ?? "";
      const words = ` ${tokens(text).join(" ")} `;
      const version = character.versions.some(
        (v) => v.personId === credit.personId && v.appearances.some((a) => a.titleKey === credit.titleKey)
      );
      if (!version && titles[credit.titleKey] && phrases.some((phrase) => words.includes(` ${phrase} `))) {
        near.add(`${credit.name}: ${text}`);
      }
    }
    if (near.size > 0) console.log(`   ? near: ${[...near].slice(0, 12).join(" | ")}`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
