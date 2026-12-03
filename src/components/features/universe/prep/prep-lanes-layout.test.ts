import { describe, expect, it } from "vitest";
import type { BuilderHero, BuilderTitle, BuilderVersion } from "./prep-builder";
import {
  ACTOR_X,
  AXIS_END,
  AXIS_START,
  FOOT,
  LABEL_CHAR,
  ROW,
  TOP,
  WIDTH,
  layout,
} from "./prep-lanes-layout";

function title(key: string, year: number, isMovie = true): BuilderTitle {
  return {
    key,
    title: `Title ${key}`,
    year,
    date: `${year}-06-01`,
    href: `/${isMovie ? "movie" : "series"}/${key.replace(/\D/g, "") || "1"}/t`,
    posterUrl: null,
    isMovie,
    runtime: 120,
    continuity: "mcu",
  };
}

const TITLES: Record<string, BuilderTitle> = Object.fromEntries(
  [
    title("a2005", 2005),
    title("a2007", 2007),
    title("b2015", 2015),
    title("c2022", 2022),
    title("d2025", 2025),
    title("e2011", 2011),
    title("e2019", 2019),
    title("f2014", 2014),
    title("f2016", 2016),
    title("g2013", 2013),
  ].map((t) => [t.key, t])
);

function version(personId: number, actor: string, arrives: boolean, keys: string[]): BuilderVersion {
  return { personId, actor, arrives, titleKeys: keys };
}

function hero(id: number, role: string, versions: BuilderVersion[]): BuilderHero {
  return {
    id,
    role,
    actor: versions.find((v) => v.arrives)?.actor ?? "",
    portraitUrl: null,
    versions,
    otherRoles: [],
    marks: [],
  };
}

// Four actors whose runs never overlap: one row (the Mister Fantastic case).
const FANTASTIC = hero(1, "Mister Fantastic", [
  version(11, "Pedro Pascal", true, ["d2025"]),
  version(12, "Ioan Gruffudd", false, ["a2005", "a2007"]),
  version(13, "Miles Teller", false, ["b2015"]),
  version(14, "John Krasinski", false, ["c2022"]),
]);

// A second actor inside the first one's run: a second row, named in the gutter.
const XAVIER = hero(2, "Professor Charles Xavier", [
  version(21, "Patrick Stewart", true, ["a2005", "c2022"]),
  version(22, "James McAvoy", false, ["e2011", "e2019"]),
]);

describe("prep lanes layout", () => {
  it("packs runs that do not overlap into one row", () => {
    const chart = layout([FANTASTIC], TITLES, "2026-12-18");
    expect(chart.rows).toBe(1);
    const group = chart.groups[0];
    expect(group?.rows).toBe(1);
    const lanes = group?.lanes ?? [];
    expect(lanes).toHaveLength(4);
    expect(new Set(lanes.map((lane) => lane.y)).size).toBe(1);
    // The arriving actor is named in the gutter, the others beside their runs.
    const arriving = lanes.find((lane) => lane.version.arrives);
    expect(arriving?.label).toEqual({ place: "gutter", x: ACTOR_X, text: "Pedro Pascal" });
    for (const lane of lanes.filter((l) => !l.version.arrives)) {
      expect(lane.label.place).not.toBe("gutter");
    }
  });

  it("never lets two runs, or a run and a name, overlap in a row", () => {
    const chart = layout([FANTASTIC, XAVIER], TITLES, "2026-12-18");
    for (const group of chart.groups) {
      const bySlot = new Map<number, [number, number][]>();
      for (const lane of group.lanes) {
        const end = lane.version.arrives ? WIDTH : (lane.endX ?? lane.startX);
        const width = lane.label.text.length * LABEL_CHAR;
        const span: [number, number] =
          lane.label.place === "before"
            ? [lane.label.x - width, end]
            : lane.label.place === "after"
              ? [lane.startX, lane.label.x + width]
              : [lane.version.arrives ? lane.startX : AXIS_START, end];
        const row = bySlot.get(lane.slot) ?? [];
        for (const [a, b] of row) {
          expect(span[0] < b && a < span[1]).toBe(false);
        }
        row.push(span);
        bySlot.set(lane.slot, row);
      }
    }
  });

  it("gives an overlapping run its own row, named in the gutter", () => {
    const chart = layout([XAVIER], TITLES, "2026-12-18");
    expect(chart.rows).toBe(2);
    const mcavoy = chart.groups[0]?.lanes.find((lane) => lane.version.actor === "James McAvoy");
    expect(mcavoy?.slot).toBe(1);
    expect(mcavoy?.label.place).toBe("gutter");
    expect(mcavoy?.guideX).toBe(mcavoy?.startX);
  });

  it("is exactly as tall as its rows, and reports its shape", () => {
    const chart = layout([FANTASTIC, XAVIER], TITLES, "2026-12-18");
    expect(chart.rows).toBe(3);
    expect(chart.height).toBe(TOP + 3 * ROW + FOOT);
    expect(chart.ratio).toBeCloseTo(WIDTH / chart.height, 2);
    // The second character starts where the first one's rows end.
    expect(chart.groups[1]?.top).toBe((chart.groups[0]?.top ?? 0) + ROW);
  });

  it("keeps every stop and run on the time axis", () => {
    const chart = layout([FANTASTIC, XAVIER], TITLES, "2026-12-18");
    for (const lane of chart.groups.flatMap((group) => group.lanes)) {
      for (const stop of lane.stops) {
        expect(stop.x).toBeGreaterThanOrEqual(AXIS_START);
        expect(stop.x).toBeLessThanOrEqual(AXIS_END);
      }
      if (lane.endX !== null) expect(lane.endX).toBeLessThanOrEqual(AXIS_END);
    }
  });

  it("is deterministic", () => {
    const a = layout([XAVIER, FANTASTIC], TITLES, "2026-12-18");
    const b = layout([XAVIER, FANTASTIC], TITLES, "2026-12-18");
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("puts the characters with the most actors first", () => {
    const solo = hero(3, "Shuri", [version(31, "Letitia Wright", true, ["f2014", "f2016"])]);
    const chart = layout([solo, FANTASTIC], TITLES, "2026-12-18");
    expect(chart.groups.map((group) => group.hero.role)).toEqual(["Mister Fantastic", "Shuri"]);
  });
});
