import { describe, it, expect } from "vitest";
import { describeLibraryView, pickPageQuery } from "./ai-page-query";

describe("pickPageQuery", () => {
  it("forwards only whitelisted library params", () => {
    expect(pickPageQuery("/library/ratings", "?tab=x&type=series&rating=loved&utm_source=x")).toEqual({
      type: "series",
      rating: "loved",
    });
  });

  it("works on a client-sent record too (server re-sanitizes the body)", () => {
    expect(
      pickPageQuery("/library/watchlist", { type: "movies", secret: "nope", q: "  heat  " })
    ).toEqual({ type: "movies", q: "heat" });
  });

  it("drops empty / over-long values and unknown routes", () => {
    expect(pickPageQuery("/library", "?type=&q=" + "x".repeat(101))).toBeUndefined();
    expect(pickPageQuery("/movie/1/heat", "?tab=ratings")).toBeUndefined();
    expect(pickPageQuery("/", "?tab=x")).toBeUndefined();
  });

  it("covers the other URL-state pages", () => {
    expect(pickPageQuery("/discussions", "?tab=following")).toEqual({ tab: "following" });
    expect(pickPageQuery("/search", "?q=heat&type=movie&semantic=1")).toEqual({
      q: "heat",
      type: "movie",
    });
  });

  it("forwards only the tune state on home", () => {
    expect(pickPageQuery("/", "?tune=series,darker&utm_source=x")).toEqual({ tune: "series,darker" });
    expect(pickPageQuery("/", "?utm_source=x")).toBeUndefined();
  });

  it("ignores prototype keys on records", () => {
    const rec = Object.create({ type: "inherited" }) as Record<string, string>;
    expect(pickPageQuery("/library", rec)).toBeUndefined();
  });
});

describe("describeLibraryView", () => {
  it("names the section (from the path) and its filters", () => {
    expect(describeLibraryView("/library", undefined)).toMatch(/^overview/);
    expect(describeLibraryView("/library/watching", undefined)).toBe(
      "Watching (Up Next + Continue Watching) section"
    );
    expect(describeLibraryView("/library/ratings", { type: "series", rating: "loved" })).toBe(
      "Ratings section (type=series, rating=loved)"
    );
  });
});
