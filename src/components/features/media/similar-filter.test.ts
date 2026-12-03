import { describe, expect, it } from "vitest";
import { filterRecommendations, isPoorlyRated, type SimilarHistory } from "./similar-filter";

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
  const items = [t(1), t(2, 3.9, 900), t(3), t(4)];

  it("drops only poorly rated titles before the viewer is known (server HTML = first render)", () => {
    expect(filterRecommendations(items, "movie", null).map((i) => i.id)).toEqual([1, 3, 4]);
  });

  it("drops what the viewer watched or disliked, keeping the order", () => {
    const history: SimilarHistory = {
      watched: (id, type) => type === "movie" && id === 3,
      disliked: (id) => id === 4,
    };
    expect(filterRecommendations(items, "movie", history).map((i) => i.id)).toEqual([1]);
  });

  it("asks about the row's own media type", () => {
    const seen: string[] = [];
    const history: SimilarHistory = {
      watched: (id, type) => (seen.push(`${type}:${id}`), false),
      disliked: () => false,
    };
    filterRecommendations([t(7)], "series", history);
    expect(seen).toEqual(["series:7"]);
  });
});
