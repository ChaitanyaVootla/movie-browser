import { describe, expect, it } from "vitest";
import type { ExternalRating } from "@/types";
import {
  floorJustAdded,
  goodEnoughPick,
  isDislikedRating,
  plainlyBad,
  visibleForViewer,
  type ViewerHistory,
} from "./viewer-filter";
import { groupByMonth } from "./rows";

const r = (name: string, rating: number): ExternalRating => ({ name, rating: String(rating) });

describe("quality floor", () => {
  it("drops a film plainly bad on IMDb or Rotten Tomatoes", () => {
    // War of the Worlds (2025), as stored: TMDB 4.0, IMDb 2.4, RT 4%
    expect(plainlyBad([r("TMDB", 40), r("IMDb", 24), r("Rotten Tomatoes", 4)])).toBe(true);
    expect(plainlyBad([r("IMDb", 54)])).toBe(true);
    expect(plainlyBad([r("Rotten Tomatoes", 39)])).toBe(true);
    expect(plainlyBad([r("IMDb", 70), r("Rotten Tomatoes", 76)])).toBe(false);
    expect(plainlyBad([])).toBe(false);
  });

  it("keeps films over 6.5 with 200 votes", () => {
    expect(goodEnoughPick({ rating: 7.7, votes: 29361, ratings: [r("IMDb", 79)] })).toBe(true);
    expect(goodEnoughPick({ rating: 6.8, votes: 300, ratings: [] })).toBe(true);
  });

  it("lets a film just under 6.5 in when IMDb or the critics like it (Kalki 2898-AD)", () => {
    expect(goodEnoughPick({ rating: 6.4, votes: 219, ratings: [r("IMDb", 70), r("Rotten Tomatoes", 76)] })).toBe(true);
  });

  it("drops a middling film with a bad stored score (Apocalypse Z: New World)", () => {
    expect(goodEnoughPick({ rating: 6.2, votes: 278, ratings: [r("IMDb", 51)] })).toBe(false);
  });

  it("drops a film with too few votes to trust", () => {
    expect(goodEnoughPick({ rating: 8.6, votes: 43, ratings: [] })).toBe(false);
  });

  it("drops a high TMDB score the critics pan", () => {
    expect(goodEnoughPick({ rating: 7.0, votes: 900, ratings: [r("Rotten Tomatoes", 20)] })).toBe(false);
  });
});

describe("floorJustAdded", () => {
  const t = (id: number, rating: number, votes: number) => ({ id, rating, votes });

  it("keeps only films over 6.0 with 50 votes when four or more pass", () => {
    const list = [t(1, 6.5, 106), t(2, 5.9, 29), t(3, 7, 60), t(4, 6.1, 80), t(5, 8, 90), t(6, 4, 500)];
    expect(floorJustAdded(list).map((x) => x.id)).toEqual([1, 3, 4, 5]);
  });

  it("brings a short list back to four from the relaxed floor, in the list's order", () => {
    const list = [t(1, 5.6, 25), t(2, 6.5, 106), t(3, 3, 900), t(4, 5.9, 29), t(5, 7, 70), t(6, 5.8, 40)];
    expect(floorJustAdded(list).map((x) => x.id)).toEqual([1, 2, 4, 5]);
  });

  it("never brings back a film under the relaxed floor", () => {
    const list = [t(1, 3, 900), t(2, 5.0, 100), t(3, 6.5, 60)];
    expect(floorJustAdded(list).map((x) => x.id)).toEqual([3]);
  });
});

describe("the viewer's own history", () => {
  const items = Array.from({ length: 16 }, (_, i) => ({ id: i + 1, mediaType: "movie" as const }));

  it("disliked = thumb down, or a score of 4/10 or lower", () => {
    expect(isDislikedRating(-1, null)).toBe(true);
    expect(isDislikedRating(null, 4)).toBe(true);
    expect(isDislikedRating(1, 5)).toBe(false);
    expect(isDislikedRating(undefined, undefined)).toBe(false);
  });

  it("without history (guest, server HTML) shows the first N in order", () => {
    expect(visibleForViewer(items, 10, null).map((x) => x.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("shows the first N of the 16 the viewer has neither watched nor disliked", () => {
    const history: ViewerHistory = {
      watched: (id) => [1, 3, 5].includes(id),
      disliked: (id) => id === 2,
    };
    expect(visibleForViewer(items, 10, history).map((x) => x.id)).toEqual([4, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
  });

  it("shows what is left rather than padding with seen films", () => {
    const history: ViewerHistory = { watched: (id) => id > 2, disliked: () => false };
    expect(visibleForViewer(items, 10, history).map((x) => x.id)).toEqual([1, 2]);
  });

  it("drops a finished series but keeps one in progress (the history decides per type)", () => {
    const mixed = [
      { id: 7, mediaType: "tv" as const },
      { id: 8, mediaType: "tv" as const },
    ];
    const history: ViewerHistory = { watched: (id, mt) => mt === "tv" && id === 7, disliked: () => false };
    expect(visibleForViewer(mixed, 10, history).map((x) => x.id)).toEqual([8]);
  });
});

describe("groupByMonth (Coming soon)", () => {
  const t = (id: number, date: string) => ({
    id,
    mediaType: "movie" as const,
    title: `T${id}`,
    href: "",
    posterPath: null,
    backdropPath: null,
    date,
    rating: 0,
    votes: 0,
    genres: [],
  });

  it("groups consecutive releases by month, named with the year", () => {
    const groups = groupByMonth([t(1, "2026-12-16"), t(2, "2026-12-25"), t(3, "2027-01-02"), t(4, "")]);
    expect(groups.map((g) => [g.label, g.items.map((i) => i.id)])).toEqual([
      ["December 2026", [1, 2]],
      ["January 2027", [3]],
    ]);
  });
});
