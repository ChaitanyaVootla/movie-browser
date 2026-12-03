import { describe, expect, it } from "vitest";
import {
  catchUpLeft,
  isSeenHref,
  mediaRefFromHref,
  seenSentence,
  seenState,
  tallySeen,
  type ViewerLibrary,
} from "./seen";

const library: ViewerLibrary = {
  watchedMovies: new Set([10, 20]),
  seriesProgress: new Map([
    [100, { watched: 8, total: 8 }],
    [200, { watched: 3, total: 10 }],
    [300, { watched: 5, total: null }],
    [400, { watched: 0, total: 6 }],
  ]),
};

const EMPTY: ViewerLibrary = { watchedMovies: new Set(), seriesProgress: new Map() };

describe("mediaRefFromHref", () => {
  it("reads the type and id from a site path", () => {
    expect(mediaRefFromHref("/movie/693134/dune-part-two")).toEqual({ type: "movie", id: 693134 });
    expect(mediaRefFromHref("/series/90228")).toEqual({ type: "series", id: 90228 });
    expect(mediaRefFromHref("/series/90228/dune-prophecy?x=1")).toEqual({
      type: "series",
      id: 90228,
    });
  });

  it("rejects anything that is not a title path", () => {
    expect(mediaRefFromHref("/person/1/someone")).toBeNull();
    expect(mediaRefFromHref("/movie/abc")).toBeNull();
    expect(mediaRefFromHref("/movie/12abc")).toBeNull();
    expect(mediaRefFromHref("https://example.com/movie/1")).toBeNull();
    expect(mediaRefFromHref("/movie/0")).toBeNull();
  });
});

describe("seenState", () => {
  it("uses watchedMovies for films", () => {
    expect(seenState({ type: "movie", id: 10 }, library)).toBe("seen");
    expect(seenState({ type: "movie", id: 11 }, library)).toBe("unseen");
  });

  it("calls a series seen only when its progress reaches the episode count", () => {
    expect(seenState({ type: "series", id: 100 }, library)).toBe("seen");
    expect(seenState({ type: "series", id: 200 }, library)).toBe("started");
    // Unknown total: watching, never "seen" (same as the poster cards).
    expect(seenState({ type: "series", id: 300 }, library)).toBe("started");
    expect(seenState({ type: "series", id: 400 }, library)).toBe("unseen");
    expect(seenState({ type: "series", id: 999 }, library)).toBe("unseen");
  });

  it("does not mix up a film and a series with the same id", () => {
    expect(seenState({ type: "series", id: 10 }, library)).toBe("unseen");
    expect(seenState({ type: "movie", id: 100 }, library)).toBe("unseen");
  });

  it("treats an unparseable title as unseen", () => {
    expect(seenState(null, library)).toBe("unseen");
    expect(isSeenHref("/person/10", library)).toBe(false);
  });
});

describe("tallySeen and seenSentence", () => {
  it("counts each href once", () => {
    const tally = tallySeen(
      ["/movie/10/a", "/movie/10/a", "/movie/11/b", "/series/200/c", "/series/100/d"],
      library
    );
    expect(tally).toEqual({ total: 4, seen: 2, started: 1, left: 2 });
    expect(seenSentence(tally)).toBe("You have seen 2 of 4.");
  });

  it("says nothing when nothing is seen, and 'all' when everything is", () => {
    expect(seenSentence(tallySeen(["/movie/10/a"], EMPTY))).toBeNull();
    expect(seenSentence(tallySeen([], library))).toBeNull();
    expect(seenSentence(tallySeen(["/movie/10/a", "/movie/20/b"], library))).toBe(
      "You have seen all 2."
    );
    expect(seenSentence(tallySeen(["/movie/10/a"], library))).toBe("You have seen it.");
  });
});

describe("catchUpLeft", () => {
  const list = [
    { href: "/movie/10/iron-man", isMovie: true, runtime: 126 },
    { href: "/movie/11/thor", isMovie: true, runtime: 115 },
    { href: "/movie/12/no-runtime", isMovie: true, runtime: null },
    { href: "/series/200/loki", isMovie: false, runtime: null },
    { href: "/series/100/wandavision", isMovie: false, runtime: null },
  ];

  it("leaves out what the viewer has seen and adds up the films' runtime", () => {
    expect(catchUpLeft(list, library)).toEqual({
      total: 5,
      seen: 2,
      started: 1,
      left: 3,
      filmsLeft: 2,
      seriesLeft: 1,
      filmMinutesLeft: 115,
    });
  });

  it("is the whole list for a viewer who has seen nothing", () => {
    const result = catchUpLeft(list, EMPTY);
    expect(result.left).toBe(5);
    expect(result.filmMinutesLeft).toBe(241);
    expect(result.seriesLeft).toBe(2);
  });

  it("counts a duplicated title once", () => {
    expect(
      catchUpLeft([...list, { href: "/movie/11/thor", isMovie: true, runtime: 115 }], library)
        .filmMinutesLeft
    ).toBe(115);
  });
});
