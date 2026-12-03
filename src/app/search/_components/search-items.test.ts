import { describe, expect, it } from "vitest";
import type { HybridSearchResult } from "@/lib/search/hybrid";
import { splitResults, titleSubtitle, toCardItem, type SearchTitle } from "./search-items";

const r = (
  id: number,
  mediaType: HybridSearchResult["mediaType"],
  title: string,
  year: string | null = "2021"
): HybridSearchResult => ({
  id,
  mediaType,
  title,
  year,
  score: 1,
  posterPath: `/p${id}.jpg`,
  voteAverage: 7.5,
  voteCount: 100,
  popularity: 10,
  matchSource: "fuzzy",
});

describe("splitResults", () => {
  it("keeps the ranking inside each group", () => {
    const out = splitResults([r(1, "movie", "Dune"), r(2, "person", "Denis"), r(3, "series", "Dune: Prophecy")]);
    expect(out.titles.map((t) => t.id)).toEqual([1, 3]);
    expect(out.people.map((p) => p.id)).toEqual([2]);
    expect(out.peopleFirst).toBe(false);
  });

  it("leads with people when the best match is a person", () => {
    expect(splitResults([r(2, "person", "Tom Hanks"), r(1, "movie", "Big")]).peopleFirst).toBe(true);
    expect(splitResults([]).peopleFirst).toBe(false);
  });
});

describe("toCardItem", () => {
  it("never invents a release date from the year (it would drive the release chip)", () => {
    const movie = toCardItem(r(1, "movie", "Dune: Part Three", "2026") as SearchTitle);
    expect(movie).toMatchObject({ id: 1, title: "Dune: Part Three", release_date: "", media_type: "movie" });
    const series = toCardItem(r(3, "series", "Dune: Prophecy") as SearchTitle);
    expect(series).toMatchObject({ name: "Dune: Prophecy", first_air_date: "", media_type: "tv" });
  });

  it("carries the poster path and the community score", () => {
    expect(toCardItem(r(1, "movie", "Dune") as SearchTitle)).toMatchObject({
      poster_path: "/p1.jpg",
      vote_average: 7.5,
      vote_count: 100,
    });
  });
});

describe("titleSubtitle", () => {
  it("is the year, with the kind for a series", () => {
    expect(titleSubtitle(r(1, "movie", "Dune") as SearchTitle)).toBe("2021");
    expect(titleSubtitle(r(3, "series", "Dune: Prophecy", "2024") as SearchTitle)).toBe("Series, 2024");
    expect(titleSubtitle(r(3, "series", "X", null) as SearchTitle)).toBe("Series");
    expect(titleSubtitle(r(1, "movie", "X", null) as SearchTitle)).toBeUndefined();
  });
});
