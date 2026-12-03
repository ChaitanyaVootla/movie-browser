import { describe, expect, it } from "vitest";
import { continueItems } from "./continue-selection";

const film = (id: number) => ({ itemId: id, isMovie: true });
const show = (id: number) => ({ itemId: id, isMovie: false });

describe("continueItems", () => {
  const watched = new Set(["movie:1", "series:20"]);
  const history = { watched: (id: number, t: string) => watched.has(`${t === "movie" ? "movie" : "series"}:${id}`) };

  it("drops films the viewer has since marked watched and series watched to the end", () => {
    expect(continueItems([], [film(1), film(2), show(20), show(21)], history)).toEqual([film(2), show(21)]);
  });

  it("drops a series already in Up Next (one card a title), never a film with the same id", () => {
    expect(continueItems([{ seriesId: 30 }], [show(30), film(30)], null)).toEqual([film(30)]);
  });

  it("keeps everything else in order without history", () => {
    expect(continueItems([], [film(1), show(20)], null)).toEqual([film(1), show(20)]);
  });
});
