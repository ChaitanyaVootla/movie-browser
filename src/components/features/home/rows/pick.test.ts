import { describe, expect, it } from "vitest";
import { pickCandidates } from "./pick";

const film = (id: number, rating: number) => ({ id, rating });

describe("pickCandidates", () => {
  const films = [film(1, 6), film(2, 7.5), film(3, 8), film(4, 6.5), film(5, 7.1), film(6, 9)];

  it("takes four from the well-liked films, starting at the day and wrapping", () => {
    // liked = 2, 3, 5, 6; day 2 starts at 5
    expect(pickCandidates(films, 2, 4).map((f) => f.id)).toEqual([5, 6, 2, 3]);
  });

  it("is the same for the same day", () => {
    expect(pickCandidates(films, 40)).toEqual(pickCandidates(films, 40));
  });

  it("fills up from the rest when the liked pool is short", () => {
    const few = [film(1, 6), film(2, 8), film(3, 8), film(4, 8), film(5, 5)];
    // liked = 2, 3, 4 (three: still used); one more from the rest
    expect(pickCandidates(few, 0, 4).map((f) => f.id)).toEqual([2, 3, 4, 1]);
  });

  it("uses every film when fewer than three are well liked", () => {
    const meh = [film(1, 6), film(2, 8), film(3, 5)];
    expect(pickCandidates(meh, 1).map((f) => f.id)).toEqual([2, 3, 1]);
  });

  it("returns nothing for no films", () => {
    expect(pickCandidates([], 3)).toEqual([]);
  });
});
