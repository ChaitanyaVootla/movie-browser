import { describe, expect, it } from "vitest";
import { packDecades, rowTitle } from "./filmography-rows";

const n = (count: number) => Array.from({ length: count }, (_, i) => i);

describe("packDecades", () => {
  it("gives every large decade its own row", () => {
    const rows = packDecades([
      ["2020s", n(11)],
      ["2010s", n(9)],
    ]);
    expect(rows.map((r) => r.decades)).toEqual([["2020s"], ["2010s"]]);
  });

  it("puts neighbouring small decades in one row (DiCaprio: 1980s 1 + TBA 2)", () => {
    const rows = packDecades([
      ["1990s", n(11)],
      ["1980s", n(1)],
      ["TBA", n(2)],
    ]);
    expect(rows.map((r) => r.decades)).toEqual([["1990s"], ["1980s", "TBA"]]);
    expect(rows[1].groups.map((g) => g.items.length)).toEqual([1, 2]);
  });

  it("does not pack small decades across a large one, and closes a full pack", () => {
    const rows = packDecades([
      ["2020s", n(2)],
      ["2010s", n(8)],
      ["2000s", n(4)],
      ["1990s", n(3)],
      ["1980s", n(2)],
    ]);
    expect(rows.map((r) => r.decades)).toEqual([
      ["2020s"],
      ["2010s"],
      ["2000s", "1990s"],
      ["1980s"],
    ]);
  });

  it("skips empty decades (all filtered out by the card mode)", () => {
    expect(packDecades([["1970s", []], ["TBA", n(1)]]).map((r) => r.decades)).toEqual([["TBA"]]);
  });
});

describe("rowTitle", () => {
  it("joins with commas and a final 'and'", () => {
    expect(rowTitle(["2010s"])).toBe("2010s");
    expect(rowTitle(["1980s", "TBA"])).toBe("1980s and TBA");
    expect(rowTitle(["1990s", "1980s", "1970s"])).toBe("1990s, 1980s and 1970s");
  });
});
