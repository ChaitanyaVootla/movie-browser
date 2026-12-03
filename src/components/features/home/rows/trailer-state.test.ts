import { describe, expect, it } from "vitest";
import {
  initialTheater,
  isNewTrailer,
  queueMoveForKey,
  theaterReducer,
  trailerLabel,
  type TheaterState,
} from "./trailer-state";

const reduce = theaterReducer(4);

describe("theaterReducer", () => {
  it("selects on select, moving the tab stop with it and counting the switch", () => {
    const s = reduce(initialTheater(), { type: "select", index: 2 });
    expect(s).toEqual({ selected: 2, focused: 2, sound: false, switches: 1 });
  });

  it("re-selecting the current trailer changes nothing (no fade, no restart)", () => {
    const s0 = initialTheater();
    expect(reduce(s0, { type: "select", index: 0 })).toBe(s0);
  });

  it("arrow moves only move focus, never the selection", () => {
    let s = initialTheater();
    s = reduce(s, { type: "move", to: "next" });
    s = reduce(s, { type: "move", to: "next" });
    expect(s.focused).toBe(2);
    expect(s.selected).toBe(0);
    expect(s.switches).toBe(0);
  });

  it("does not wrap at either end; Home and End jump", () => {
    const s0 = initialTheater();
    expect(reduce(s0, { type: "move", to: "prev" })).toBe(s0);
    const end = reduce(s0, { type: "move", to: "last" });
    expect(end.focused).toBe(3);
    expect(reduce(end, { type: "move", to: "next" })).toBe(end);
    expect(reduce(end, { type: "move", to: "first" }).focused).toBe(0);
  });

  it("keeps the sound on across a switch (the old player unmounts by key)", () => {
    const playing: TheaterState = { ...initialTheater(), sound: true };
    const s = reduce(playing, { type: "select", index: 1 });
    expect(s.sound).toBe(true);
    expect(s.selected).toBe(1);
    expect(reduce(s, { type: "sound", on: false }).sound).toBe(false);
  });

  it("clamps out-of-range indexes", () => {
    expect(reduce(initialTheater(), { type: "select", index: 99 }).selected).toBe(3);
    expect(reduce(initialTheater(), { type: "focus", index: -5 }).focused).toBe(0);
  });
});

describe("queueMoveForKey", () => {
  it("maps both arrow axes plus Home/End, and nothing else", () => {
    expect(queueMoveForKey("ArrowRight")).toBe("next");
    expect(queueMoveForKey("ArrowDown")).toBe("next");
    expect(queueMoveForKey("ArrowLeft")).toBe("prev");
    expect(queueMoveForKey("ArrowUp")).toBe("prev");
    expect(queueMoveForKey("Home")).toBe("first");
    expect(queueMoveForKey("End")).toBe("last");
    expect(queueMoveForKey("Enter")).toBeNull();
    expect(queueMoveForKey(" ")).toBeNull();
  });
});

describe("trailer queue wording", () => {
  it("names a trailer by its own title, without the film's", () => {
    expect(trailerLabel("Dune: Part Three | Official Teaser 2", "Dune: Part Three", "Teaser")).toBe("Official Teaser 2");
    expect(trailerLabel("Official Trailer", "Avatar", "Trailer")).toBe("Official Trailer");
    expect(trailerLabel("Avatar", "Avatar", "Trailer")).toBe("Trailer");
    expect(trailerLabel(undefined, "Avatar", "Teaser")).toBe("Teaser");
  });

  it("calls a trailer new for two weeks by calendar day, never before mount", () => {
    expect(isNewTrailer("2026-11-25T17:00:00Z", "2026-12-03")).toBe(true);
    expect(isNewTrailer("2026-11-19T00:00:00Z", "2026-12-03")).toBe(true);
    expect(isNewTrailer("2026-11-18T23:59:00Z", "2026-12-03")).toBe(false);
    expect(isNewTrailer("2026-12-04T00:00:00Z", "2026-12-03")).toBe(false);
    expect(isNewTrailer("2026-12-01T00:00:00Z", null)).toBe(false);
    expect(isNewTrailer("", "2026-12-03")).toBe(false);
  });
});
