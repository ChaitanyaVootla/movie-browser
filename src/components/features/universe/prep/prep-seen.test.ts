import { describe, expect, it } from "vitest";
import type { ViewerLibrary } from "@/lib/features/seen";
import type { BuilderHero, BuilderTitle } from "./prep-builder";
import { heroSummary, heroTally, stopStates } from "./prep-seen";

function title(key: string, href: string, isMovie = true): BuilderTitle {
  return {
    key,
    title: key,
    year: 2020,
    date: "2020-01-01",
    href,
    posterUrl: null,
    isMovie,
    runtime: 100,
    continuity: "mcu",
  };
}

const TITLES: Record<string, BuilderTitle> = {
  film: title("film", "/movie/10/film"),
  other: title("other", "/movie/11/other"),
  show: title("show", "/series/20/show", false),
  done: title("done", "/series/21/done", false),
  unknown: title("unknown", "/series/22/unknown", false),
};

const LIBRARY: ViewerLibrary = {
  watchedMovies: new Set([10]),
  seriesProgress: new Map([
    [20, { watched: 3, total: 12 }],
    [21, { watched: 9, total: 9 }],
    [22, { watched: 2, total: null }],
  ]),
};

const HERO: BuilderHero = {
  id: 1,
  role: "Thor",
  actor: "Chris Hemsworth",
  portraitUrl: null,
  versions: [
    { personId: 1, actor: "Chris Hemsworth", arrives: true, titleKeys: ["film", "other", "show"] },
    { personId: 2, actor: "Natalie Portman", arrives: false, titleKeys: ["done"] },
  ],
  otherRoles: [],
  marks: [],
};

describe("prep seen states", () => {
  it("is empty before the library is in (the server HTML)", () => {
    expect(stopStates(TITLES, null)).toEqual({});
  });

  it("marks seen films and series, and started series with their share", () => {
    const states = stopStates(TITLES, LIBRARY);
    expect(states.film).toEqual({ state: "seen", progress: null });
    expect(states.done).toEqual({ state: "seen", progress: null });
    expect(states.show).toEqual({ state: "started", progress: 0.25 });
    // A started series with no episode count has no arc length to draw.
    expect(states.unknown).toEqual({ state: "started", progress: null });
    expect(states.other).toBeUndefined();
  });

  it("counts the character's own titles only (the target-release actor)", () => {
    const states = stopStates(TITLES, LIBRARY);
    expect(heroTally(HERO, states)).toEqual({ total: 3, seen: 1 });
  });

  it("says how much is seen only once something is", () => {
    expect(heroSummary(HERO, {})).toBe(
      "Thor, played by 2 actors: Chris Hemsworth, Natalie Portman. 3 titles with Chris Hemsworth."
    );
    expect(heroSummary(HERO, stopStates(TITLES, LIBRARY))).toBe(
      "Thor, played by 2 actors: Chris Hemsworth, Natalie Portman. 3 titles with Chris Hemsworth, 1 seen."
    );
    const solo = { ...HERO, versions: HERO.versions.slice(0, 1) };
    const all = { film: { state: "seen" as const, progress: null }, other: { state: "seen" as const, progress: null }, show: { state: "seen" as const, progress: null } };
    expect(heroSummary(solo, all)).toBe("Thor, Chris Hemsworth. 3 titles, all seen.");
  });
});
