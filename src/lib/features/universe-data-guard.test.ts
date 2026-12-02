/**
 * The guard that stops ISR from caching a universe page rendered without TMDB
 * data (see .claude/rules/feature-pages.md, "The build-time prerender trap").
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const hydrateEntries = vi.fn();
const getPrepData = vi.fn();
vi.mock("@/server/services/universes/hydrate", () => ({
  hydrateEntries: (...args: unknown[]) => hydrateEntries(...args),
}));
vi.mock("@/server/services/universes/prep", () => ({
  getPrepData: (...args: unknown[]) => getPrepData(...args),
}));

import { DOOMSDAY } from "@/lib/universes/doomsday";
import { DUNE } from "@/lib/universes/dune";
import { assertUniverseData } from "./universe-data-guard";

const hydrated = { posterPath: "/p.jpg", backdropPath: "/b.jpg", releaseDate: "2021-09-15" };
const blank = { posterPath: null, backdropPath: null, releaseDate: null };

beforeEach(() => {
  hydrateEntries.mockReset();
  getPrepData.mockReset();
});

describe("assertUniverseData", () => {
  it("passes a guide whose titles all came back from TMDB", async () => {
    hydrateEntries.mockResolvedValue(DUNE.entries.map(() => hydrated));
    await expect(assertUniverseData(DUNE)).resolves.toBeUndefined();
  });

  it("allows one title with nothing on TMDB", async () => {
    hydrateEntries.mockResolvedValue(DUNE.entries.map((_, i) => (i === 0 ? blank : hydrated)));
    await expect(assertUniverseData(DUNE)).resolves.toBeUndefined();
  });

  it("throws when TMDB answered for none of the titles (placeholder key, outage)", async () => {
    hydrateEntries.mockResolvedValue(DUNE.entries.map(() => blank));
    await expect(assertUniverseData(DUNE)).rejects.toThrow(/universe_data_unavailable: dune/);
  });

  it("throws when two titles are missing", async () => {
    hydrateEntries.mockResolvedValue(DUNE.entries.map((_, i) => (i < 2 ? blank : hydrated)));
    await expect(assertUniverseData(DUNE)).rejects.toThrow(/2 of 8 titles/);
  });

  it("throws for a prep page with no cast, and passes one with a cast", async () => {
    getPrepData.mockResolvedValue({ characters: [] });
    await expect(assertUniverseData(DOOMSDAY)).rejects.toThrow(/avengers-doomsday has no cast/);
    getPrepData.mockResolvedValue({ characters: [{ id: 1 }] });
    await expect(assertUniverseData(DOOMSDAY)).resolves.toBeUndefined();
  });
});
