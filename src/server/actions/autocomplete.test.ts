import { expect, it, vi } from "vitest";
import { browseParamsFromSearch } from "@/lib/discover";
import { getAutocompleteSuggestions } from "./autocomplete";
import { ftsPrefixSearchTitles } from "@/server/db/postgres/fts-search";

vi.mock("@/server/db/postgres/fts-search", () => ({
  ftsPrefixSearchTitles: vi.fn(async () => []),
  ftsPrefixSearchPeople: async () => [],
  squashedPrefixSearchTitles: async () => [],
  squashedPrefixSearchPeople: async () => [],
}));
vi.mock("@/server/db/postgres/fuzzy-search", () => ({ fuzzySearch: async () => [] }));
vi.mock("@/lib/logger", () => ({ dataLogger: { debug: vi.fn(), error: vi.fn() } }));

it("rejects oversized input before database lookup", async () => {
  vi.mocked(ftsPrefixSearchTitles).mockClear();
  expect((await getAutocompleteSuggestions("a".repeat(101))).suggestions).toEqual([]);
  expect(ftsPrefixSearchTitles).not.toHaveBeenCalled();
});

it.each([
  ["199", { media_type: "movie", year_gte: 1990, year_lte: 1999 }],
  ["Netflix", { with_watch_providers: [8] }],
  ["prim", { with_watch_providers: [9] }],
  ["max", { with_watch_providers: [1899] }],
] as const)("returns a usable Browse destination for %s", async (query, expected) => {
  const { suggestions } = await getAutocompleteSuggestions(query);
  const filter = suggestions.find((s) => s.type === "filter");
  expect(filter?.value).toMatch(/^\/browse\?/);
  const params = new URL(filter!.value, "https://themoviebrowser.com").searchParams;
  expect(browseParamsFromSearch(params)).toMatchObject(expected);
});
