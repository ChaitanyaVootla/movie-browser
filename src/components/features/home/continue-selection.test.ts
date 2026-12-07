import { describe, expect, it } from "vitest";
import { continueItems } from "./continue-selection";

const film = (id: number) => ({ itemId: id, isMovie: true });
const show = (id: number) => ({ itemId: id, isMovie: false });

describe("continueItems", () => {
  it("keeps titles the viewer has watched before: opening a service again is a rewatch", () => {
    // Owner report (Dec 7 2026): Frankenstein, already marked watched, vanished from
    // the row right after "Watch on Netflix". A watched mark is not a reason to hide.
    expect(continueItems([], [film(1), film(2), show(20), show(21)])).toEqual([
      film(1),
      film(2),
      show(20),
      show(21),
    ]);
  });

  it("drops a series already in Up Next (one card a title), never a film with the same id", () => {
    expect(continueItems([{ seriesId: 30 }], [show(30), film(30)])).toEqual([film(30)]);
  });

  it("keeps the stored order", () => {
    expect(continueItems([], [film(1), show(20)])).toEqual([film(1), show(20)]);
  });
});
