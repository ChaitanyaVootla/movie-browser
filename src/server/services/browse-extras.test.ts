/**
 * The /browse details list's one read: bounded, read-only, region-scoped,
 * streaming services before rentals, and failing open to nothing.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const movieFindMany = vi.fn();
const seriesFindMany = vi.fn();
const watchFindMany = vi.fn();
vi.mock("@/server/db/postgres", () => ({
  prisma: {
    movie: { findMany: (...a: unknown[]) => movieFindMany(...a) },
    series: { findMany: (...a: unknown[]) => seriesFindMany(...a) },
    watchOption: { findMany: (...a: unknown[]) => watchFindMany(...a) },
  },
}));
const ratingsBatch = vi.fn();
vi.mock("@/server/db/cached-queries", () => ({
  getMovieRatingsBatchDirect: (ids: number[]) => ratingsBatch(ids),
  getSeriesRatingsBatchDirect: (ids: number[]) => ratingsBatch(ids),
}));
const hooks = vi.fn();
vi.mock("@/server/services/title-hooks", () => ({
  getTitleHooks: (refs: unknown) => hooks(refs),
}));
vi.mock("@/lib/logger", () => ({
  dataLogger: { child: () => ({ warn: vi.fn(), debug: vi.fn(), error: vi.fn() }) },
}));

import { browseExtrasQuery } from "@/lib/browse/extras-query";
import { MAX_EXTRAS_IDS, getBrowseExtras } from "./browse-extras";

const provider = (name: string, priority: number) => ({ name, logoPath: `/${name}.png`, priority });

beforeEach(() => {
  vi.clearAllMocks();
  movieFindMany.mockResolvedValue([
    { id: 1, runtime: 142, overview: "A long story. ".repeat(40) },
    { id: 2, runtime: 0, overview: "Short." },
  ]);
  seriesFindMany.mockResolvedValue([]);
  ratingsBatch.mockResolvedValue([
    { id: 1, external_data: { ratings: { imdb: { rating: 8.1, votes: 1000 } } } },
  ]);
  hooks.mockResolvedValue({ "movie:2": "A heist that goes sideways." });
  watchFindMany.mockResolvedValue([
    { movieId: 1, seriesId: null, type: "RENT", provider: provider("Apple TV Store", 1) },
    { movieId: 1, seriesId: null, type: "FLATRATE", provider: provider("Netflix", 5) },
    { movieId: 1, seriesId: null, type: "ADS", provider: provider("Tubi", 9) },
    { movieId: 1, seriesId: null, type: "ADS", provider: provider("Netflix Standard with Ads", 2) },
    {
      movieId: 1,
      seriesId: null,
      type: "FLATRATE",
      provider: provider("HBO Max Amazon Channel", 1),
    },
    { movieId: 1, seriesId: null, type: "FLATRATE", provider: provider("HBO Max", 7) },
    { movieId: 1, seriesId: null, type: "FLATRATE", provider: provider("Netflix", 5) },
    { movieId: 2, seriesId: null, type: "BUY", provider: provider("Google Play", 2) },
  ]);
});

describe("getBrowseExtras", () => {
  it("scopes watch options to the region and the asked ids", async () => {
    await getBrowseExtras("movie", "US", [1, 2]);
    expect(watchFindMany.mock.calls[0][0]).toMatchObject({
      where: { movieId: { in: [1, 2] }, countryCode: "US" },
    });
  });

  it("lists streaming services by priority, once each, and flags rent-only titles", async () => {
    const out = await getBrowseExtras("movie", "US", [1, 2]);
    // Channels and ad tiers fold into their service; plain services first.
    expect(out[1].services.map((s) => s.name)).toEqual(["Netflix", "HBO Max", "Tubi"]);
    expect(out[1].rentOrBuy).toBe(false);
    expect(out[2].services).toEqual([]);
    expect(out[2].rentOrBuy).toBe(true);
  });

  it("prefers the one-liner and cuts the overview only when there is none", async () => {
    const out = await getBrowseExtras("movie", "US", [1, 2]);
    expect(out[2].hook).toBe("A heist that goes sideways.");
    expect(out[2].overview).toBeNull();
    expect(out[1].overview?.endsWith("…")).toBe(true);
    expect(out[1].overview!.length).toBeLessThanOrEqual(281);
  });

  it("drops a zero runtime and adds IMDb from the stored ratings", async () => {
    const out = await getBrowseExtras("movie", "US", [1, 2]);
    expect(out[1].runtime).toBe(142);
    expect(out[2].runtime).toBeNull();
    expect(out[1].ratings.map((r) => r.name)).toContain("IMDb");
  });

  it("caps the ids and fails open", async () => {
    const many = Array.from({ length: MAX_EXTRAS_IDS + 10 }, (_, i) => i + 1);
    await getBrowseExtras("movie", "US", many);
    expect(movieFindMany.mock.calls[0][0].where.id.in).toHaveLength(MAX_EXTRAS_IDS);

    watchFindMany.mockRejectedValueOnce(new Error("db down"));
    expect(await getBrowseExtras("movie", "US", [1])).toEqual({});
  });
});

describe("browseExtrasQuery", () => {
  it("sorts and dedupes ids so the edge key is canonical", () => {
    expect(browseExtrasQuery("tv", "IN", [30, 4, 30])).toBe("ids=4%2C30&region=IN&type=tv");
  });
});
