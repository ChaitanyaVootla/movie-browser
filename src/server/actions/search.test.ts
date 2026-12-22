// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { enhancedSearch, quickSearch } from "./search";

const mocks = vi.hoisted(() => ({
  lexical: vi.fn(),
  describe: vi.fn(),
  tmdb: vi.fn(),
  rate: vi.fn(),
  movie: vi.fn(),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/server/services/search/guarded-description", () => ({
  guardedDescription: mocks.describe,
}));
vi.mock("@/lib/search/rate-limit", () => ({ checkSearchRateLimit: mocks.rate }));
vi.mock("@/lib/search", () => ({
  hybridQuickSearchLexical: mocks.lexical,
  classifyQueryIntent: () => ({}),
}));
vi.mock("@/server/services/tmdb", () => ({ searchMulti: mocks.tmdb }));
vi.mock("@/server/db/postgres", () => ({
  prisma: { movie: { findMany: mocks.movie }, series: { findMany: async () => [] } },
}));
beforeEach(() => {
  vi.resetAllMocks();
  mocks.rate.mockReturnValue(0);
});

it("rejects oversized palette input before TMDB lookup", async () => {
  expect(await quickSearch("a".repeat(101))).toEqual({ results: [] });
  expect(mocks.tmdb).not.toHaveBeenCalled();
});

it("keeps remakes distinct and merges only new, safe fallback results", async () => {
  mocks.lexical.mockResolvedValue([
    { id: 1, mediaType: "movie", title: "Dune", year: "1984" },
    { id: 2, mediaType: "movie", title: "Dune", year: "2021" },
  ]);
  mocks.movie.mockResolvedValue([
    { id: 2, genres: [{ genre: { name: "Drama" } }], ratings: [{ score: 8 }] },
  ]);
  const movie = { media_type: "movie", title: "Dune", release_date: "2021-01-01" };
  mocks.tmdb.mockResolvedValue({
    results: [
      { ...movie, id: 2 },
      { ...movie, id: 3, adult: true },
      { ...movie, id: 4 },
      { ...movie, id: 5, release_date: "1990-01-01" },
    ],
  });
  const result = await enhancedSearch({ query: "Dune (2021)", page: 1 });
  expect(mocks.lexical).toHaveBeenCalledWith("Dune", 36);
  expect(result.results.map((r) => r.id)).toEqual([2, 4]);
  expect(result.results[0]).toMatchObject({ voteAverage: 8, genres: ["Drama"] });
  expect(mocks.describe).not.toHaveBeenCalled();
});

it("does not mix descriptive results with title hits or retry rejected requests", async () => {
  mocks.describe.mockResolvedValue([]);
  await enhancedSearch({ query: "time loop", semantic: true, page: 1 });
  mocks.rate.mockReturnValue(5);
  const result = await enhancedSearch({ query: "time loop", semantic: true, page: 1 });
  expect(result.issue).toBe("limited");
  expect(mocks.describe).toHaveBeenCalledTimes(1);
  expect(mocks.tmdb).not.toHaveBeenCalled();
  expect(mocks.lexical).not.toHaveBeenCalled();
});
