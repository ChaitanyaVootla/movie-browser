/**
 * The one database read of the Spotlight pages: read-only, at most one query
 * per media type, id and hook only, capped, and failing open to no hooks.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const findMany = vi.fn();
vi.mock("@/server/db/postgres", () => ({
  prisma: { aiData: { findMany: (...args: unknown[]) => findMany(...args) } },
}));
vi.mock("@/lib/logger", () => ({
  dataLogger: { child: () => ({ warn: vi.fn(), debug: vi.fn(), error: vi.fn() }) },
}));

import { NO_HOOKS, type TitleRef } from "@/lib/features/title-hooks";
import { MAX_HOOK_TITLES, getTitleHooks } from "./title-hooks";

interface FindManyArgs {
  where: { movieId?: { in: number[] }; seriesId?: { in: number[] } };
  select: Record<string, boolean>;
}

function calls(): FindManyArgs[] {
  return findMany.mock.calls.map((call) => call[0] as FindManyArgs);
}

beforeEach(() => {
  findMany.mockReset();
});

describe("getTitleHooks", () => {
  it("makes no query for no titles", async () => {
    expect(await getTitleHooks([])).toBe(NO_HOOKS);
    expect(await getTitleHooks([null, undefined])).toBe(NO_HOOKS);
    expect(findMany).not.toHaveBeenCalled();
  });

  it("makes one query for films only", async () => {
    findMany.mockResolvedValue([{ movieId: 1, hook: " A film  hook. " }]);
    const hooks = await getTitleHooks([
      { id: 1, mediaType: "movie" },
      { id: 2, mediaType: "movie" },
    ]);
    expect(findMany).toHaveBeenCalledTimes(1);
    expect(calls()[0]?.where.movieId).toEqual({ in: [1, 2] });
    expect(hooks).toEqual({ "movie:1": "A film hook." });
  });

  it("makes one query per media type present", async () => {
    findMany.mockImplementation(async (args: FindManyArgs) =>
      args.where.movieId ? [{ movieId: 1, hook: "Film." }] : [{ seriesId: 1, hook: "Series." }]
    );
    const hooks = await getTitleHooks([
      { id: 1, mediaType: "movie" },
      { id: 1, mediaType: "series" },
      { id: 1, mediaType: "movie" },
    ]);
    expect(findMany).toHaveBeenCalledTimes(2);
    expect(hooks).toEqual({ "movie:1": "Film.", "series:1": "Series." });
  });

  it("selects only the id and the hook", async () => {
    findMany.mockResolvedValue([]);
    await getTitleHooks([
      { id: 1, mediaType: "movie" },
      { id: 2, mediaType: "series" },
    ]);
    const selects = calls().map((args) => Object.keys(args.select).sort());
    expect(selects).toEqual([
      ["hook", "movieId"],
      ["hook", "seriesId"],
    ]);
  });

  it("returns no hooks when the query throws", async () => {
    findMany.mockRejectedValue(new Error("database down"));
    expect(await getTitleHooks([{ id: 1, mediaType: "movie" }])).toBe(NO_HOOKS);
  });

  it("drops empty and over-long hooks", async () => {
    findMany.mockResolvedValue([
      { movieId: 1, hook: "   " },
      { movieId: 2, hook: "x".repeat(500) },
      { movieId: 3, hook: "Kept." },
    ]);
    const hooks = await getTitleHooks([1, 2, 3].map((id) => ({ id, mediaType: "movie" as const })));
    expect(hooks).toEqual({ "movie:3": "Kept." });
  });

  it(`asks about at most ${MAX_HOOK_TITLES} titles`, async () => {
    findMany.mockResolvedValue([]);
    const many: TitleRef[] = Array.from({ length: MAX_HOOK_TITLES + 40 }, (_, index) => ({
      id: index + 1,
      mediaType: "movie",
    }));
    await getTitleHooks(many);
    expect(calls()[0]?.where.movieId?.in).toHaveLength(MAX_HOOK_TITLES);
  });
});
