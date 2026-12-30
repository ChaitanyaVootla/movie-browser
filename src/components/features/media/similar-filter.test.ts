import { describe, expect, it } from "vitest";
import { filterRecommendations, isPoorlyRated } from "./similar-filter";

const t = (id: number, vote_average = 7.5, vote_count = 500) => ({ id, vote_average, vote_count });

describe("isPoorlyRated", () => {
  it("needs enough votes to judge", () => {
    expect(isPoorlyRated(t(1, 4.2, 300))).toBe(true);
    expect(isPoorlyRated(t(1, 4.2, 5))).toBe(false); // too few votes: kept
    expect(isPoorlyRated(t(1, 0, 0))).toBe(false); // unreleased: kept
    expect(isPoorlyRated(t(1, 5.5, 300))).toBe(false); // the floor itself passes
  });
});

describe("filterRecommendations", () => {
  it("drops only poorly rated titles, keeping the order", () => {
    const items = [t(1), t(2, 3.9, 900), t(3), t(4)];
    expect(filterRecommendations(items).map((i) => i.id)).toEqual([1, 3, 4]);
  });
});
