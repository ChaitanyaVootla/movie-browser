"use server";

/**
 * /browse lookups the filter panel needs at click time: keyword and studio
 * search, and names for ids that arrive in a shared URL (so its chips and title
 * read "Time travel", not "Keyword 4379"). TMDB-only, cached, Zod-validated.
 */
import { z } from "zod";
import {
  getCatalogEntity,
  getPersonBasicInfo,
  searchCompany,
  searchKeyword,
} from "@/server/services/tmdb";

export interface BrowseEntity {
  id: number;
  name: string;
  logo?: string | null;
  detail?: string;
}

const SearchSchema = z.object({
  kind: z.enum(["keyword", "company"]),
  query: z.string().trim().min(2).max(60),
});

export async function searchBrowseEntities(
  kind: "keyword" | "company",
  query: string
): Promise<BrowseEntity[]> {
  const parsed = SearchSchema.safeParse({ kind, query });
  if (!parsed.success) return [];
  try {
    if (parsed.data.kind === "keyword") {
      const { results } = await searchKeyword(parsed.data.query);
      return results.slice(0, 12).map((k) => ({ id: k.id, name: k.name }));
    }
    const { results } = await searchCompany(parsed.data.query);
    return results.slice(0, 12).map((c) => ({
      id: c.id,
      name: c.name,
      logo: c.logo_path,
      detail: c.origin_country || undefined,
    }));
  } catch {
    return [];
  }
}

const idList = z.array(z.number().int().positive()).max(20).default([]);
const NamesSchema = z.object({
  keywords: idList,
  companies: idList,
  networks: idList,
  cast: idList,
  crew: idList,
});

export type BrowseNameRequest = Partial<z.input<typeof NamesSchema>>;
export type BrowseNameResult = Record<keyof z.output<typeof NamesSchema>, Record<number, string>>;

/** Names for the ids in the current filters; a failed lookup is simply left out. */
export async function getBrowseNames(request: BrowseNameRequest): Promise<BrowseNameResult> {
  const parsed = NamesSchema.safeParse(request);
  const empty: BrowseNameResult = { keywords: {}, companies: {}, networks: {}, cast: {}, crew: {} };
  if (!parsed.success) return empty;
  const lookup = async (ids: number[], fetchName: (id: number) => Promise<string | null>) => {
    const pairs = await Promise.all(
      ids.map((id) =>
        fetchName(id)
          .then((name) => [id, name] as const)
          .catch(() => [id, null] as const)
      )
    );
    return Object.fromEntries(pairs.filter(([, n]) => n)) as Record<number, string>;
  };
  const entity = (kind: "keyword" | "company" | "network") => (id: number) =>
    getCatalogEntity(kind, id).then((e) => e.name ?? null);
  const person = (id: number) => getPersonBasicInfo(id).then((p) => p?.name ?? null);
  const d = parsed.data;
  const [keywords, companies, networks, cast, crew] = await Promise.all([
    lookup(d.keywords, entity("keyword")),
    lookup(d.companies, entity("company")),
    lookup(d.networks, entity("network")),
    lookup(d.cast, person),
    lookup(d.crew, person),
  ]);
  return { keywords, companies, networks, cast, crew };
}
