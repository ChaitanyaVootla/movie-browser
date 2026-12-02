/**
 * Which titles each Spotlight view asks an AI one-liner for: the lead of each
 * ranked list, the first box office rows and each month's top film.
 */
import { describe, expect, it } from "vitest";
import type { TitleRef } from "@/lib/features/title-hooks";
import {
  GROSS_HOOK_ROWS,
  bestHookTitles,
  boxOfficeHookTitles,
  calendarHookTitles,
  hubHookTitles,
  scopeHookTitles,
} from "./lens-hooks";

const film = (id: number): TitleRef => ({ id, mediaType: "movie" });
const show = (id: number): TitleRef => ({ id, mediaType: "series" });

describe("bestHookTitles", () => {
  it("is the first film and the first series", () => {
    expect(bestHookTitles({ films: [film(1), film(2)], series: [show(3), show(4)] })).toEqual([
      film(1),
      show(3),
    ]);
  });

  it("skips an empty list", () => {
    expect(bestHookTitles({ films: [], series: [show(3)] })).toEqual([show(3)]);
    expect(bestHookTitles({ films: [], series: [] })).toEqual([]);
  });
});

describe("boxOfficeHookTitles", () => {
  it(`is the first ${GROSS_HOOK_ROWS} rows`, () => {
    const rows = [1, 2, 3, 4, 5].map(film);
    expect(boxOfficeHookTitles({ rows })).toEqual([film(1), film(2), film(3)]);
  });

  it("reads a row without a media type as a film", () => {
    expect(boxOfficeHookTitles({ rows: [{ id: 9 }] })).toEqual([film(9)]);
  });
});

describe("calendarHookTitles", () => {
  it("is each month's top film, skipping empty months", () => {
    const months = [{ films: [film(1), film(2)] }, { films: [] }, { films: [film(3)] }];
    expect(calendarHookTitles(months)).toEqual([film(1), film(3)]);
  });
});

describe("hubHookTitles", () => {
  it("is the best leads, the top grosses and the months", () => {
    expect(
      hubHookTitles({
        best: { films: [film(1)], series: [show(2)] },
        boxOffice: { rows: [film(3), film(4)] },
        calendar: { months: [{ films: [film(5)] }] },
      })
    ).toEqual([film(1), show(2), film(3), film(4), film(5)]);
  });
});

describe("scopeHookTitles", () => {
  it("is the three list leads, the top grosses and each month's top film", () => {
    expect(
      scopeHookTitles({
        mostVoted: [film(1), film(9)],
        best: { films: [film(2)] },
        series: { titles: [show(3)] },
        gross: [4, 5, 6, 7].map(film),
        months: [{ films: [film(8)] }, { films: [] }],
      })
    ).toEqual([film(1), film(2), show(3), film(4), film(5), film(6), film(8)]);
  });

  it("skips empty lists", () => {
    expect(
      scopeHookTitles({
        mostVoted: [],
        best: { films: [] },
        series: { titles: [] },
        gross: [],
        months: [],
      })
    ).toEqual([]);
  });
});
