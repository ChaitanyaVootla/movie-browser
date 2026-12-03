import { describe, it, expect, vi } from "vitest";

vi.mock("./index", () => ({}));
vi.mock("@/server/utils", () => ({ getCountryCode: vi.fn(), SSR_RENDER_COUNTRY: "IN" }));

import { groupScrapedLinksByCountry, knownReleaseFacts } from "./integration";

describe("knownReleaseFacts", () => {
  const release = (type: number, date: string) => ({
    certification: "",
    release_date: `${date}T00:00:00.000Z`,
    type,
    note: "",
  });

  it("reads the types and the earliest home release from a TMDB response", () => {
    expect(
      knownReleaseFacts({
        release_dates: {
          results: [
            { iso_3166_1: "US", release_dates: [release(3, "2026-10-19"), release(4, "2026-11-24")] },
            { iso_3166_1: "FR", release_dates: [release(3, "2026-10-21"), release(5, "2027-02-17")] },
            { iso_3166_1: "IT", release_dates: [release(1, "2026-09-02")] },
          ],
        },
      })
    ).toEqual({ release_types: [1, 3, 4, 5], home_release_date: "2026-11-24" });
  });

  it("has no home release for a cinema-only film", () => {
    expect(
      knownReleaseFacts({
        release_dates: { results: [{ iso_3166_1: "US", release_dates: [release(3, "2026-11-18")] }] },
      })
    ).toEqual({ release_types: [3] });
  });

  it("falls back to what PG's read transform stored when there is no TMDB response", () => {
    // PG data has no `release_dates` at all (the cast in hydration/index.ts hides that).
    const pg = { known_release_types: [3, 4], known_home_release_date: "2026-11-24" };
    expect(
      knownReleaseFacts(pg as unknown as Parameters<typeof knownReleaseFacts>[0])
    ).toEqual({ release_types: [3, 4], home_release_date: "2026-11-24" });
  });

  it("says nothing when nothing is known", () => {
    expect(knownReleaseFacts({ release_dates: { results: [] } })).toEqual({});
  });
});

describe("groupScrapedLinksByCountry", () => {
  it("keeps each deep link in its own country (was: everything in IN → 5x duplicates on the detail page)", () => {
    const map = groupScrapedLinksByCountry([
      { provider: "Apple TV Store", link: "https://tv.apple.com/in/x", price: "Rent ₹399", country: "IN" },
      { provider: "Apple TV Store", link: "https://tv.apple.com/us/x", price: "Rent $24.99", country: "US" },
      { provider: "Cineplex Entertainment", link: "https://cineplex.com/x", price: "In cinemas", country: "CA" },
      { provider: "Netflix", link: "https://netflix.com/title/1", price: "Subscription" },
    ]);
    expect(Object.keys(map ?? {}).sort()).toEqual(["CA", "IN", "US"]);
    expect(map?.IN?.map((l) => l.link)).toEqual(["https://tv.apple.com/in/x", "https://netflix.com/title/1"]);
    expect(map?.US).toHaveLength(1);
  });
  it("returns undefined for no links", () => {
    expect(groupScrapedLinksByCountry([])).toBeUndefined();
  });
});
