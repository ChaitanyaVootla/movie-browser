import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  query: vi.fn(),
  indexed: vi.fn(),
  exact: vi.fn(),
  embed: vi.fn(),
  stored: vi.fn(),
  ann: vi.fn(),
}));

vi.mock("@/server/db/postgres", () => ({ prisma: { $queryRawUnsafe: db.query } }));
vi.mock("@/server/db/postgres/fuzzy-search", () => ({ findExactMatch: db.exact }));
vi.mock("@/server/db/postgres/vector-index", () => ({ hasVectorIndex: db.indexed }));
vi.mock("@/server/db/postgres/vector-search", async (original) => ({
  ...(await original<typeof import("@/server/db/postgres/vector-search")>()),
  annSearch: db.ann,
  fetchEmbedding: db.stored,
}));
vi.mock("@/lib/embeddings", () => ({ generateQueryEmbedding: db.embed }));

import { searchDescription } from "./description";

beforeEach(() => {
  vi.resetAllMocks();
  db.indexed.mockResolvedValue(true);
  db.ann.mockResolvedValue([{ id: 4, dist: 0.2, query: 0 }]);
  db.query.mockResolvedValue([]);
  db.embed.mockResolvedValue([0.2]);
});

describe("searchDescription", () => {
  it("shares one embedding across both bounded searches and ranks the combined list", async () => {
    db.query.mockResolvedValueOnce([{ score: 0.6 }]).mockResolvedValueOnce([{ score: 0.8 }]);
    const matches = await searchDescription("time loop on a train");
    expect(db.embed).toHaveBeenCalledTimes(1);
    expect(db.ann).toHaveBeenCalledTimes(2);
    expect(matches.map((item) => item.score)).toEqual([0.8, 0.6]);
    for (const [sql] of db.query.mock.calls) {
      expect(sql).toContain("adult IS NOT TRUE");
      expect(sql).toContain("unnest($1::int[]");
    }
  });

  it("uses the stored seed and excludes it without an external call", async () => {
    db.exact.mockResolvedValue({ mediaType: "movie", id: 42 });
    db.stored.mockResolvedValue([1, 0]);
    await searchDescription("movies like Inception");
    expect(db.embed).not.toHaveBeenCalled();
    expect(db.ann).toHaveBeenCalledTimes(1);
    expect(db.ann).toHaveBeenCalledWith(
      expect.objectContaining({
        table: "movies",
        queries: [[1, 0]],
        excludeIds: [42],
      })
    );
  });

  it("binds language, decade and genre without dropping filters when no rows match", async () => {
    const query = "Korean thriller movies from the 1990s";
    expect(await searchDescription(query)).toEqual([]);
    expect(db.embed).toHaveBeenCalledWith(query);
    expect(db.query).toHaveBeenCalledTimes(1);
    expect(db.query.mock.calls[0].slice(3, 6)).toEqual([1990, 1999, "ko"]);
    expect(db.query.mock.calls[0].at(-1)).toEqual(["thriller"]);
  });

  it("fails before spending when no ANN index is ready", async () => {
    db.indexed.mockResolvedValue(false);
    await expect(searchDescription("a lonely astronaut")).rejects.toThrow("unavailable");
    expect(db.embed).not.toHaveBeenCalled();
    expect(db.ann).not.toHaveBeenCalled();
  });
});
