/**
 * Builds src/lib/title-looks/control-set.ts: the top 75 movies and top 25 series
 * by TMDB vote count (adult excluded), plus the editorial "custom candidate" flags.
 * Run: npx tsx scripts/fetch-control-set.ts   (reads TMDB_API_KEY from .env.local)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { CURATED } from "../src/lib/title-fx/pick";

const CREAM = new Set(["movie:157336", "series:66732", "movie:438631", "movie:693134"]);

/** Editorial: franchise flagships and visually iconic titles that merit hand-made props. */
const CUSTOM: Record<string, string> = {
  "movie:120": "Middle-earth: the Shire, Mithril and the One Ring give a hand-made prop set, like the Spotlight page.",
  "movie:121": "Helm's Deep rain and torches, Isengard fire: iconic set pieces for hand-made props.",
  "movie:122": "Beacons of Gondor and Mount Doom: a signature silhouette and ember palette.",
  "series:1399": "Iron Throne, sigils and sworn houses: the strongest case for fully custom per-house treatment.",
  "movie:671": "Hogwarts, house crests and wand light are instantly recognisable props.",
  "movie:603": "Green falling code is the film's identity; a bespoke rain-of-glyphs layer.",
  "movie:11": "Hyperspace streaks and the opening crawl: a signature motion language.",
  "movie:19995": "Bioluminescent Pandora: glowing flora and floating-mountain atmosphere.",
  "series:93405": "Pink guards, geometric masks and the playground palette: strong graphic identity.",
  "series:1396": "Desert amber, periodic-table tiles and the pork-pie hat: iconic graphic props.",
  "movie:27205": "Folding city and spinning totem: distinctive motion signature.",
  "movie:155": "Gotham rain and the bat signal: a one-of-a-kind light source.",
  "movie:24428": "Avengers assemble: team emblem and Stark-tech HUD overlays.",
  "movie:299534": "Infinity Stones and the gauntlet snap: a dissolving-ash signature.",
  "movie:76341": "Chrome, fire and desert dust: a high-contrast kinetic look.",
  "movie:284054": "Wakanda: vibranium glow and Afrofuturist patterns suit hand-made props.",
  "series:82856": "Mandalorian beskar armour, helmet visor and desert-planet dust: a recognisable prop set.",
  "movie:22": "Cursed Aztec gold, ghost-ship fog and sea light: a distinct maritime treatment.",
  "series:119051": "Gothic Nevermore, the dance and a monochrome-plus-one-colour palette.",
  "series:60574": "Industrial Birmingham smoke and flat caps: strong period atmosphere.",
};

interface Row { id: number; title?: string; name?: string; release_date?: string; first_air_date?: string; vote_count: number; vote_average: number; poster_path: string | null }

function apiKey(): string {
  const env = readFileSync(resolve(".env.local"), "utf8");
  const m = env.match(/^TMDB_API_KEY=(.*)$/m);
  if (!m) throw new Error("TMDB_API_KEY missing from .env.local");
  return m[1].trim().replace(/^["']|["']$/g, "");
}

async function top(kind: "movie" | "tv", n: number, key: string): Promise<Row[]> {
  const out: Row[] = [];
  for (let page = 1; out.length < n && page <= 10; page++) {
    const url = `https://api.themoviedb.org/3/discover/${kind}?sort_by=vote_count.desc&include_adult=false&language=en-US&page=${page}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${key}` } }).then(async (r) => (r.ok ? r : fetch(`${url}&api_key=${key}`)));
    if (!res.ok) throw new Error(`TMDB ${kind} page ${page}: ${res.status}`);
    const json = (await res.json()) as { results: Row[] };
    out.push(...json.results);
  }
  return out.slice(0, n);
}

async function detail(k: string, key: string): Promise<Row> {
  const [type, id] = k.split(":");
  const url = `https://api.themoviedb.org/3/${type === "series" ? "tv" : "movie"}/${id}?language=en-US`;
  let res = await fetch(url, { headers: { Authorization: `Bearer ${key}` } });
  if (!res.ok) res = await fetch(`${url}&api_key=${key}`);
  if (!res.ok) throw new Error(`TMDB ${k}: ${res.status}`);
  return (await res.json()) as Row;
}

async function main(): Promise<void> {
  const key = apiKey();
  const [movies, series] = await Promise.all([top("movie", 75, key), top("tv", 25, key)]);
  const toEntry = (type: "movie" | "series", r: Row, rank: number, tier: "cream" | "top") => {
    const k = `${type}:${r.id}`;
    const date = r.release_date ?? r.first_air_date ?? "";
    const year = date ? Number(date.slice(0, 4)) : null;
    const why = CUSTOM[k] ?? "";
    return { key: k, rank, title: r.title ?? r.name ?? k, year: Number.isFinite(year) ? year : null, votes: r.vote_count, voteAverage: Math.round(r.vote_average * 10) / 10, posterPath: r.poster_path, tier, customCandidate: why !== "", why };
  };
  const entries = [
    ...movies.map((r) => ({ type: "movie" as const, r })),
    ...series.map((r) => ({ type: "series" as const, r })),
  ]
    .sort((a, b) => b.r.vote_count - a.r.vote_count)
    .map(({ type, r }, i) => {
      const k = `${type}:${r.id}`;
      const date = r.release_date ?? r.first_air_date ?? "";
      const year = date ? Number(date.slice(0, 4)) : null;
      const why = CUSTOM[k] ?? "";
      return {
        key: k,
        rank: i + 1,
        title: r.title ?? r.name ?? k,
        year: Number.isFinite(year) ? year : null,
        votes: r.vote_count,
        voteAverage: Math.round(r.vote_average * 10) / 10,
        posterPath: r.poster_path,
        tier: CREAM.has(k) ? "cream" : "top",
        customCandidate: why !== "",
        why,
      };
    });
  const inSet = new Set(entries.map((e) => e.key));
  const extras = [];
  for (const k of Object.keys(CURATED).filter((c) => !inSet.has(c))) {
    const r = await detail(k, key);
    extras.push(toEntry(k.startsWith("series:") ? "series" : "movie", r, 0, CREAM.has(k) ? "cream" : "top"));
  }
  const body = `// GENERATED by scripts/fetch-control-set.ts (${new Date().toISOString().slice(0, 10)}). Do not edit by hand.
export interface ControlSetEntry {
  key: \`\${"movie" | "series"}:\${number}\`;
  rank: number;
  title: string;
  year: number | null;
  votes: number;
  voteAverage: number;
  posterPath: string | null;
  tier: "cream" | "top";
  customCandidate: boolean;
  why: string;
}

export const CONTROL_SET: ControlSetEntry[] = ${JSON.stringify(entries, null, 2)};

/** CURATED titles outside the top 100 (rank 0). */
export const CONTROL_SET_EXTRAS: ControlSetEntry[] = ${JSON.stringify(extras, null, 2)};
`;
  writeFileSync(resolve("src/lib/title-looks/control-set.ts"), body);
  console.log(`wrote ${entries.length} entries`);
  for (const e of entries) console.log(`${e.rank}\t${e.key}\t${e.title}${e.customCandidate ? "\t*" : ""}${e.tier === "cream" ? "\tCREAM" : ""}`);
  const missing = Object.keys(CUSTOM).filter((k) => !entries.some((e) => e.key === k));
  console.log("editorial ids not in the top 100:", missing.join(", "));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
