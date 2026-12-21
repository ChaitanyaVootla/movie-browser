import { MOVIE_GENRES, TV_GENRES } from "@/lib/constants";
import { generateQueryEmbedding } from "@/lib/embeddings";
import type { HybridSearchResult } from "@/lib/search/hybrid";
import { classifyQueryIntent, type ExtractedFilters } from "@/lib/search/intent";
import { prisma } from "@/server/db/postgres";
import { notAdult } from "@/server/db/postgres/adult-filter";
import { findExactMatch } from "@/server/db/postgres/fuzzy-search";
import { hasVectorIndex } from "@/server/db/postgres/vector-index";
import {
  annSearch,
  candidateParams,
  candidateSetSql,
  fetchEmbedding,
  type VectorTable,
} from "@/server/db/postgres/vector-search";

// Only explicit genres constrain matches. The intent parser also infers genres
// from plot words like "space" and "spy", which would exclude good matches.
function explicitGenres(table: VectorTable, query: string, filters: ExtractedFilters) {
  const names = table === "movies" ? MOVIE_GENRES : TV_GENRES;
  const words = query.toLowerCase().replace(/\bsci[ -]?fi\b/g, "science fiction");
  const explicit = filters.genres?.filter((g) => new RegExp(`\\b${g}\\b`).test(words)) ?? [];
  // TV combines some genres, e.g. Sci-Fi & Fantasy, and has no Thriller tag.
  return Object.values(names)
    .map((name) => name.toLowerCase())
    .filter((name) =>
      name
        .replace("sci-fi", "science fiction")
        .split(" & ")
        .some((g) => explicit.includes(g))
    );
}

async function candidates(
  table: VectorTable,
  vector: number[],
  filters: ExtractedFilters,
  genres: string[],
  excludeId?: number
): Promise<HybridSearchResult[]> {
  const hits = await annSearch({
    table,
    queries: [vector],
    k: 300,
    excludeIds: excludeId ? [excludeId] : undefined,
  });
  if (!hits?.length) return [];
  const { ids, dists } = candidateParams(hits);
  const movie = table === "movies";
  const type = movie ? "movie" : "series";
  const date = movie ? "t.release_date" : "t.first_air_date";
  const runtime = movie ? "t.runtime" : "t.episode_run_time[1]";
  const [start, end] = filters.yearRange ?? [filters.year, filters.year];
  // Identifiers below are closed constants. All query values use bind parameters.
  // Keep selective filters outside the HNSW scan so they cannot force a full scan.
  return prisma.$queryRawUnsafe<HybridSearchResult[]>(
    `SELECT t.id, t.${movie ? "title" : "name"} AS title, '${type}' AS "mediaType",
            t.poster_path AS "posterPath", EXTRACT(YEAR FROM ${date})::text AS year,
            LEFT(t.overview, 300) AS overview, tags.genres,
            r.score AS "voteAverage", r.vote_count AS "voteCount",
            'semantic' AS "matchSource", 1 - c.dist AS "semanticScore",
            1 - c.dist + 0.006 * ln(1 + LEAST(10000, COALESCE(r.vote_count, 0)))
              + COALESCE(0.012 * (r.score - 5) * r.vote_count / (r.vote_count + 100), 0) AS score
       FROM ${candidateSetSql(1, 2)}
       JOIN ${table} t ON t.id = c.cid
       LEFT JOIN ratings r ON r.${type}_id = t.id
         AND r.source_id = (SELECT id FROM data_sources WHERE slug = 'tmdb')
       CROSS JOIN LATERAL (
         SELECT ARRAY(SELECT g.name FROM ${type}_genres j JOIN genres g ON g.id = j.genre_id
                       WHERE j.${type}_id = t.id) AS genres
       ) tags
      WHERE ${notAdult("t")}
        AND c.dist <= 0.70
        AND ($3::int IS NULL OR EXTRACT(YEAR FROM ${date}) BETWEEN $3 AND $4::int)
        AND ($5::text IS NULL OR t.original_language = $5)
        AND ($6::text IS NULL OR $6 = ANY(t.origin_country))
        AND ($7::int IS NULL OR ${runtime} >= $7)
        AND ($8::int IS NULL OR ${runtime} BETWEEN 1 AND $8)
        AND ($9::float8 IS NULL OR r.score >= $9)
        AND (cardinality($10::text[]) = 0 OR EXISTS (
          SELECT 1 FROM unnest(tags.genres) genre WHERE lower(genre) = ANY($10)
        ))
      ORDER BY score DESC, t.id LIMIT 24`,
    ids,
    dists,
    start ?? null,
    end ?? null,
    filters.language ?? null,
    filters.country ?? null,
    filters.runtime?.min ?? null,
    filters.runtime?.max ?? null,
    filters.minRating ?? null,
    genres
  );
}

/** Explicit submit only. Never classify with an LLM or embed a rewritten query. */
export async function searchDescription(query: string): Promise<HybridSearchResult[]> {
  const movies = /\b(movies?|films?)\b/i.test(query);
  const series = /\b(series|shows?|tv)\b/i.test(query);
  const tables: VectorTable[] = [];
  if ((!series || movies) && (await hasVectorIndex("movies"))) tables.push("movies");
  if ((!movies || series) && (await hasVectorIndex("series"))) tables.push("series");
  if (!tables.length) throw new Error("Description search index unavailable");

  const normalized = query
    .replace(/\b(thriller|drama|western|romance)s\b/gi, "$1")
    .replace(/\bcomedies\b/gi, "comedy")
    .replace(/\bdocumentaries\b/gi, "documentary");
  // The generic parser treats "Korean thriller movies" as movies by a
  // director named "Korean thriller". We already resolved the media type.
  // Keep "movies like X" intact, including plurals inside the title.
  const prompt = /\b(like|similar to)\b/i.test(query)
    ? query
    : normalized.replace(/\b(movies?|films?|shows?|tv|series)\b/gi, " ");
  const filters = classifyQueryIntent(prompt).extractedFilters ?? {};
  const seed = filters.similarTo && (await findExactMatch(filters.similarTo.title));
  const source = seed && seed.mediaType !== "person" ? seed : null;
  const stored =
    source && (await fetchEmbedding(source.mediaType === "movie" ? "movies" : "series", source.id));
  const vector = stored ?? (await generateQueryEmbedding(query));

  const results: HybridSearchResult[] = [];
  for (const table of tables) {
    const tags = explicitGenres(table, normalized, filters);
    const exclude =
      source?.mediaType === (table === "movies" ? "movie" : "series") ? source.id : undefined;
    results.push(...(await candidates(table, vector, filters, tags, exclude)));
  }
  return results.sort((a, b) => b.score - a.score).slice(0, 24);
}
