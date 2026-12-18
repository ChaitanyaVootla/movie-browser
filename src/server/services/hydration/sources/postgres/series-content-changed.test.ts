/**
 * A season change must count as a DISPLAYED change (Dec 2026). `contentChanged`
 * drives the title purge (origin ISR + Cloudflare); it used to count only
 * ratings and watch links, so a newly stored season (e.g. an announced Severance
 * S3) reached PG but the page and season picker kept the cached HTML for up to
 * ~2h (1h ISR + 1h edge).
 */
import { describe, it, expect, vi } from "vitest";

/** A tx where every model/op returns an empty-ish result (PG has nothing yet). */
function emptyTx(): unknown {
  return new Proxy(
    {},
    {
      get: () =>
        new Proxy(
          {},
          {
            get: (_m, op: string) => async () => {
              if (op === "findMany") return [];
              if (op === "count") return 0;
              if (op === "findUnique" || op === "findFirst") return null;
              if (op === "createMany" || op === "deleteMany" || op === "updateMany")
                return { count: 0 };
              return { id: 1 };
            },
          }
        ),
    }
  );
}

vi.mock("@/server/db/postgres", () => ({
  prisma: { $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(emptyTx()) },
  Prisma: { JsonNull: null },
}));

import { upsertSeriesToPostgres } from "./series-upsert";
import { seasonChangeIsDisplayed, type SeasonWriteStats } from "./season-upserts";
import type { EnrichedData } from "../../types";
import type { TmdbSeriesData } from "../tmdb";

const noEnrichment = {
  ratings: {},
  scrapedWatchLinks: [],
  watchLinkCountries: [],
  externalIds: {},
  source: "tmdb",
} as unknown as EnrichedData;

const series = (seasons: unknown[]): TmdbSeriesData =>
  ({
    id: 95396,
    name: "Severance",
    vote_average: 8.4,
    vote_count: 1000,
    seasons,
    images: { backdrops: [], posters: [], logos: [] },
    videos: { results: [] },
    genres: [],
  }) as unknown as TmdbSeriesData;

const zero: SeasonWriteStats = {
  seasonsInserted: 0,
  seasonsUpdated: 0,
  seasonsDeleted: 0,
  episodesInserted: 0,
  episodesUpdated: 0,
  episodesDeleted: 0,
};

describe("seasonChangeIsDisplayed", () => {
  it("counts season rows and episode rows appearing or disappearing", () => {
    expect(seasonChangeIsDisplayed(zero)).toBe(false);
    expect(seasonChangeIsDisplayed({ ...zero, seasonsInserted: 1 })).toBe(true);
    expect(seasonChangeIsDisplayed({ ...zero, seasonsUpdated: 1 })).toBe(true);
    expect(seasonChangeIsDisplayed({ ...zero, seasonsDeleted: 1 })).toBe(true);
    expect(seasonChangeIsDisplayed({ ...zero, episodesInserted: 1 })).toBe(true);
    expect(seasonChangeIsDisplayed({ ...zero, episodesDeleted: 1 })).toBe(true);
  });

  it("does not purge for episode field edits alone (stills, overviews fill in often)", () => {
    expect(seasonChangeIsDisplayed({ ...zero, episodesUpdated: 5 })).toBe(false);
  });
});

describe("upsertSeriesToPostgres contentChanged", () => {
  it("is true when a new season row is written", async () => {
    const out = await upsertSeriesToPostgres(
      series([
        {
          id: 3,
          season_number: 3,
          name: "Season 3",
          overview: "",
          poster_path: null,
          air_date: null,
          episode_count: 0,
          episodes: [],
        },
      ]),
      noEnrichment
    );
    expect(out).toEqual({ written: true, contentChanged: true });
  });

  it("stays false when nothing displayed changed", async () => {
    const out = await upsertSeriesToPostgres(series([]), noEnrichment);
    expect(out).toEqual({ written: true, contentChanged: false });
  });
});
