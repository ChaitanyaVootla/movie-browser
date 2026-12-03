import { describe, expect, it } from "vitest";
import {
  REWATCH_MAX_ITEMS,
  affinity,
  anniversaryAge,
  dayNumber,
  selectRewatch,
  sequelWindow,
  type RewatchHistoryRow,
} from "./select";

const TODAY = "2026-12-03";

let nextId = 100;
function row(over: Partial<RewatchHistoryRow> = {}): RewatchHistoryRow {
  nextId += 1;
  return {
    id: nextId,
    title: `Film ${nextId}`,
    backdropPath: "/b.jpg",
    posterPath: "/p.jpg",
    releaseDate: "2010-06-15",
    collectionId: null,
    watchCount: 1,
    lastSeen: "2022-05-01",
    score: 9,
    thumb: null,
    liked: false,
    ratedOn: "2022-05-01",
    favorite: false,
    sequelTitle: null,
    sequelDate: null,
    provider: null,
    ...over,
  };
}

/** Three plain qualifiers, so a test's row of interest is not hidden by the minimum. */
const filler = () => [row({ score: 8 }), row({ score: 8 }), row({ score: 8 })];

describe("dayNumber / sequelWindow", () => {
  it("parses calendar days and rejects junk", () => {
    expect(dayNumber("1970-01-02")).toBe(1);
    expect(dayNumber("2026-13-40x")).toBeNull();
  });
  it("spans 14 days back and 60 ahead", () => {
    expect(sequelWindow(TODAY)).toEqual({ from: "2026-11-19", to: "2027-02-01" });
    expect(sequelWindow("nope")).toBeNull();
  });
});

describe("affinity", () => {
  it("rules out low scores and thumbs down", () => {
    expect(affinity(row({ score: 6 }))).toBeNull();
    expect(affinity(row({ score: null, thumb: -1 }))).toBeNull();
    // A heart does not rescue a low score: the score is the more specific signal.
    expect(affinity(row({ score: 5, liked: true }))).toBeNull();
  });
  it("orders favourite > 10 > 9 > 8, and counts rewatches", () => {
    const fav = affinity(row({ score: null, favorite: true })) ?? 0;
    const ten = affinity(row({ score: 10 })) ?? 0;
    const nine = affinity(row({ score: 9 })) ?? 0;
    const eight = affinity(row({ score: 8 })) ?? 0;
    expect(fav).toBeGreaterThan(ten);
    expect(ten).toBeGreaterThan(nine);
    expect(nine).toBeGreaterThan(eight);
    expect(affinity(row({ score: null, watchCount: 3 }))).toBeGreaterThan(1.4);
  });
});

describe("anniversaryAge", () => {
  it("finds round anniversaries within three days", () => {
    expect(anniversaryAge("1996-12-05", TODAY)).toBe(30);
    expect(anniversaryAge("2016-11-30", TODAY)).toBe(10);
  });
  it("ignores non-round ages, far days and young films", () => {
    expect(anniversaryAge("1997-12-03", TODAY)).toBeNull(); // 29
    expect(anniversaryAge("1996-12-10", TODAY)).toBeNull(); // 7 days away
    expect(anniversaryAge("2021-12-03", TODAY)).toBeNull(); // 5 years
  });
  it("wraps around New Year", () => {
    expect(anniversaryAge("2006-12-30", "2027-01-01")).toBe(20);
  });
});

describe("selectRewatch", () => {
  it("returns nothing below the minimum (never a thin row)", () => {
    expect(selectRewatch([row(), row()], TODAY)).toEqual([]);
    expect(selectRewatch([], TODAY)).toEqual([]);
  });

  it("returns nothing for an invalid day", () => {
    expect(selectRewatch([row(), row(), row()], "yesterday")).toEqual([]);
  });

  it("skips films seen within a year, and films without a backdrop", () => {
    const recent = row({ lastSeen: "2026-06-01", score: 10 });
    const noArt = row({ backdropPath: null, score: 10 });
    const ids = selectRewatch([recent, noArt, ...filler()], TODAY).map((p) => p.id);
    expect(ids).not.toContain(recent.id);
    expect(ids).not.toContain(noArt.id);
    expect(ids).toHaveLength(3);
  });

  it("treats a dateless watch by the day it was written (lastSeen is an upper bound)", () => {
    // Marked last month, date unknown: could have been seen years ago, but we cannot know.
    const dateless = row({ lastSeen: "2026-11-01", score: 10 });
    expect(selectRewatch([dateless, ...filler()], TODAY).map((p) => p.id)).not.toContain(dateless.id);
  });

  it("uses the rating day when there is no watch event", () => {
    const ratedOnly = row({ watchCount: 0, lastSeen: null, ratedOn: "2024-01-10", score: 10 });
    const picks = selectRewatch([ratedOnly, ...filler()], TODAY);
    expect(picks[0]?.id).toBe(ratedOnly.id);
    expect(picks[0]?.reason).toBe("You gave it 5 stars in 2024");
  });

  it("needs real affinity without a hook: an unrated single watch does not qualify", () => {
    const meh = row({ score: null });
    const seven = row({ score: 7 });
    const ids = selectRewatch([meh, seven, ...filler()], TODAY).map((p) => p.id);
    expect(ids).not.toContain(meh.id);
    expect(ids).not.toContain(seven.id);
  });

  it("puts 'before the sequel' first, even for an unrated film, with a shorter gap", () => {
    const dune2 = row({
      title: "Dune: Part Two",
      score: null,
      releaseDate: "2024-02-27",
      lastSeen: "2026-03-01",
      collectionId: 726871,
      sequelTitle: "Dune: Part Three",
      sequelDate: "2026-12-15",
    });
    const picks = selectRewatch([...filler(), dune2], TODAY);
    expect(picks[0]).toMatchObject({ id: dune2.id, reasonKind: "sequel", reason: "Before Dune: Part Three, out Dec 15" });
  });

  it("words a sequel that opened recently, and drops one too far away", () => {
    const opened = row({ collectionId: 1, sequelTitle: "Part Two", sequelDate: "2026-11-27", score: null });
    const today = row({ collectionId: 2, sequelTitle: "Part Four", sequelDate: TODAY, score: null });
    const far = row({ collectionId: 3, sequelTitle: "Part Nine", sequelDate: "2027-06-01", score: null });
    const picks = selectRewatch([opened, today, far, ...filler()], TODAY);
    const byId = new Map(picks.map((p) => [p.id, p.reason]));
    expect(byId.get(opened.id)).toBe("Part Two is out now");
    expect(byId.get(today.id)).toBe("Part Four is out today");
    expect(byId.has(far.id)).toBe(false);
  });

  it("never offers a sequel-hook film the viewer disliked", () => {
    const bad = row({ score: 4, collectionId: 9, sequelTitle: "Next", sequelDate: "2026-12-20" });
    expect(selectRewatch([bad, ...filler()], TODAY).map((p) => p.id)).not.toContain(bad.id);
  });

  it("keeps one film per collection", () => {
    const a = row({ collectionId: 7, score: 10, releaseDate: "2001-12-19" });
    const b = row({ collectionId: 7, score: 9, releaseDate: "2002-12-18" });
    const picks = selectRewatch([a, b, ...filler()], TODAY);
    expect(picks.map((p) => p.id)).toContain(a.id);
    expect(picks.map((p) => p.id)).not.toContain(b.id);
  });

  it("picks the reason in priority order", () => {
    const anniversary = row({ releaseDate: "1996-12-05", score: 8 });
    const fav = row({ favorite: true, score: 10, watchCount: 3 });
    const rewatched = row({ watchCount: 3, score: 9 });
    const loved = row({ score: null, liked: true, ratedOn: "2023-02-02" });
    const thisYear = row({ score: 8, ratedOn: "2026-02-02", lastSeen: "2020-01-01" });
    const picks = selectRewatch([anniversary, fav, rewatched, loved, thisYear], TODAY);
    const reasons = new Map(picks.map((p) => [p.id, p.reason]));
    expect(reasons.get(anniversary.id)).toBe("30 years old this week");
    expect(reasons.get(fav.id)).toBe("One of your four favourites");
    expect(reasons.get(rewatched.id)).toBe("You've seen it 3 times");
    expect(reasons.get(loved.id)).toBe("You loved it in 2023");
    expect(reasons.get(thisYear.id)).toBe("You gave it 4 stars");
  });

  it("formats half stars", () => {
    const nine = row({ score: 9, ratedOn: "2021-03-03" });
    const picks = selectRewatch([nine, ...filler()], TODAY);
    expect(picks.find((p) => p.id === nine.id)?.reason).toBe("You gave it 4.5 stars in 2021");
  });

  it("ranks a streamable film above an otherwise equal one, and caps the row", () => {
    const rows = Array.from({ length: 14 }, () => row({ score: 8 }));
    const onService = row({ score: 8, provider: "Netflix" });
    const picks = selectRewatch([...rows, onService], TODAY);
    expect(picks).toHaveLength(REWATCH_MAX_ITEMS);
    expect(picks[0]).toMatchObject({ id: onService.id, provider: "Netflix" });
  });

  it("ignores duplicate rows for one film", () => {
    const a = row();
    expect(selectRewatch([a, a, a], TODAY)).toEqual([]);
  });
});
