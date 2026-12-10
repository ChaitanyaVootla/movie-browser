/**
 * Builds src/lib/title-looks/candidates.generated.ts: the pool of titles that could get a
 * hand-made prop, for the "Proposed next" list on /design/title-fx/top.
 *
 * Pool = the union of
 *   - the top 200 movies and top 80 series by TMDB vote count          ("votes")
 *   - the 60 most popular movies and 30 most popular series right now   ("popular")
 *   - popular titles released in the last 18 months                     ("recent")
 *   - popular titles due in the next 6 months                           ("upcoming")
 * Adult titles are excluded. Series lists skip talk, news, soap and reality shows
 * (TMDB's popularity ranking is full of them and none can carry a prop).
 *
 * The director's decisions live in the hand-written candidate-proposals.ts, keyed by the
 * same `movie:<id>` / `tv:<id>` key. A title that enters the pool on a later run has no
 * proposal until one is written (the page shows it as "not reviewed").
 *
 * Run: npx tsx scripts/fetch-prop-candidates.ts   (reads TMDB_API_KEY from .env.local)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { CONTROL_SET, CONTROL_SET_EXTRAS } from "../src/lib/title-looks/control-set";
import { ATMOSPHERE_BASE } from "../src/lib/title-looks/control-set-base";

type Kind = "movie" | "tv";
type Source = "votes" | "popular" | "recent" | "upcoming";

interface Row {
  id: number;
  adult?: boolean;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  vote_count: number;
  vote_average: number;
  popularity: number;
  poster_path: string | null;
}

const SIZES = {
  votes: { movie: 200, tv: 80 },
  popular: { movie: 60, tv: 30 },
  recent: { movie: 40, tv: 20 },
  upcoming: { movie: 20, tv: 10 },
} as const;

/** TMDB TV genres that never carry a prop: news, reality, soap, talk. */
const SKIP_TV_GENRES = "10763,10764,10766,10767";

function apiKey(): string {
  const env = readFileSync(resolve(".env.local"), "utf8");
  const m = env.match(/^TMDB_API_KEY=(.*)$/m);
  if (!m) throw new Error("TMDB_API_KEY missing from .env.local");
  return m[1].trim().replace(/^["']|["']$/g, "");
}

function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function shiftMonths(from: Date, months: number): Date {
  const d = new Date(from);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d;
}

async function discover(kind: Kind, n: number, params: Record<string, string>, key: string): Promise<Row[]> {
  const out: Row[] = [];
  const query = new URLSearchParams({ include_adult: "false", language: "en-US", ...params });
  if (kind === "tv") query.set("without_genres", SKIP_TV_GENRES);
  for (let page = 1; out.length < n && page <= 12; page++) {
    query.set("page", String(page));
    const url = `https://api.themoviedb.org/3/discover/${kind}?${query.toString()}`;
    let res = await fetch(url, { headers: { Authorization: `Bearer ${key}` } });
    if (!res.ok) res = await fetch(`${url}&api_key=${key}`);
    if (!res.ok) throw new Error(`TMDB discover ${kind} page ${page}: ${res.status}`);
    const json = (await res.json()) as { results: Row[] };
    if (json.results.length === 0) break;
    out.push(...json.results.filter((r) => r.adult !== true));
  }
  return out.slice(0, n);
}

async function main(): Promise<void> {
  const key = apiKey();
  const now = new Date();
  const today = isoDay(now);
  const since = isoDay(shiftMonths(now, -18));
  const until = isoDay(shiftMonths(now, 6));
  const tomorrow = isoDay(new Date(now.getTime() + 86_400_000));
  const dateKey = (kind: Kind) => (kind === "movie" ? "primary_release_date" : "first_air_date");

  const lists: { kind: Kind; source: Source; rows: Row[] }[] = [];
  for (const kind of ["movie", "tv"] as const) {
    const d = dateKey(kind);
    lists.push({ kind, source: "votes", rows: await discover(kind, SIZES.votes[kind], { sort_by: "vote_count.desc" }, key) });
    lists.push({ kind, source: "popular", rows: await discover(kind, SIZES.popular[kind], { sort_by: "popularity.desc" }, key) });
    lists.push({
      kind,
      source: "recent",
      rows: await discover(kind, SIZES.recent[kind], { sort_by: "popularity.desc", [`${d}.gte`]: since, [`${d}.lte`]: today }, key),
    });
    lists.push({
      kind,
      source: "upcoming",
      rows: await discover(kind, SIZES.upcoming[kind], { sort_by: "popularity.desc", [`${d}.gte`]: tomorrow, [`${d}.lte`]: until }, key),
    });
  }

  // The control set keys series as `series:<id>`; candidates use TMDB's `tv:<id>`.
  const inControl = new Set<string>(
    [...CONTROL_SET, ...CONTROL_SET_EXTRAS, ...ATMOSPHERE_BASE].map((e) => e.key.replace(/^series:/, "tv:"))
  );

  const pool = new Map<string, Record<string, unknown> & { sources: Source[]; votes: number }>();
  for (const { kind, source, rows } of lists) {
    for (const r of rows) {
      const k = `${kind}:${r.id}`;
      const seen = pool.get(k);
      if (seen) {
        if (!seen.sources.includes(source)) seen.sources.push(source);
        continue;
      }
      const date = (kind === "movie" ? r.release_date : r.first_air_date) ?? "";
      const year = date ? Number(date.slice(0, 4)) : null;
      pool.set(k, {
        key: k,
        id: r.id,
        type: kind,
        title: r.title ?? r.name ?? k,
        year: year !== null && Number.isFinite(year) ? year : null,
        releaseDate: date || null,
        votes: r.vote_count,
        voteAverage: Math.round(r.vote_average * 10) / 10,
        popularity: Math.round(r.popularity * 10) / 10,
        posterPath: r.poster_path,
        released: date !== "" && date <= today,
        inControlSet: inControl.has(k),
        sources: [source],
      });
    }
  }
  const entries = [...pool.values()].sort((a, b) => b.votes - a.votes);

  const body = `// GENERATED by scripts/fetch-prop-candidates.ts (${today}). Do not edit by hand.
// The director's decisions are in candidate-proposals.ts, keyed by the same key.

export type CandidateSource = "votes" | "popular" | "recent" | "upcoming";

export interface PropCandidate {
  /** \`movie:<id>\` or \`tv:<id>\` (TMDB's own names; the control set says \`series:\`). */
  key: \`\${"movie" | "tv"}:\${number}\`;
  id: number;
  type: "movie" | "tv";
  title: string;
  year: number | null;
  /** ISO day, or null when TMDB has no date. */
  releaseDate: string | null;
  votes: number;
  voteAverage: number;
  popularity: number;
  posterPath: string | null;
  /** Released on or before the day this file was generated. */
  released: boolean;
  /** Already in the reviewed control set (top 100, curated extras or the atmosphere base). */
  inControlSet: boolean;
  /** Which lists put it in the pool. */
  sources: CandidateSource[];
}

/** The day the pool was fetched; \`released\` and the popularity figures are as of this day. */
export const CANDIDATES_FETCHED_ON = "${today}";

export const PROP_CANDIDATES: PropCandidate[] = ${JSON.stringify(entries, null, 2)};
`;
  writeFileSync(resolve("src/lib/title-looks/candidates.generated.ts"), body);

  const count = (s: Source, kind: Kind) => lists.find((l) => l.source === s && l.kind === kind)?.rows.length ?? 0;
  for (const s of ["votes", "popular", "recent", "upcoming"] as const) console.log(`${s}: ${count(s, "movie")} movies, ${count(s, "tv")} series`);
  console.log(`pool: ${entries.length} titles (${entries.filter((e) => e.type === "movie").length} movies, ${entries.filter((e) => e.type === "tv").length} series)`);
  console.log(`unreleased: ${entries.filter((e) => !e.released).length}; already in the control set: ${entries.filter((e) => e.inControlSet).length}`);
  for (const e of entries) console.log(`${String(e.key)}\t${String(e.title)}\t${String(e.year ?? "")}\t${e.votes}\t${String(e.popularity)}\t${e.released ? "" : "UNRELEASED"}\t${e.sources.join(",")}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
