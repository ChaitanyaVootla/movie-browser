import { describe, expect, it } from "vitest";
import { CURATED } from "@/lib/title-fx/pick";
import { CONTROL_SET, CONTROL_SET_EXTRAS } from "./control-set";

const CREAM = ["movie:157336", "series:66732", "movie:438631", "movie:693134"];

describe("control set", () => {
  it("has 100 entries with unique keys and ranks 1..100", () => {
    expect(CONTROL_SET).toHaveLength(100);
    expect(new Set(CONTROL_SET.map((e) => e.key)).size).toBe(100);
    expect(CONTROL_SET.map((e) => e.rank).sort((a, b) => a - b)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
  });
  it("is 75 movies and 25 series", () => {
    expect(CONTROL_SET.filter((e) => e.key.startsWith("movie:"))).toHaveLength(75);
    expect(CONTROL_SET.filter((e) => e.key.startsWith("series:"))).toHaveLength(25);
  });
  it("only the four skinned titles are cream", () => {
    for (const e of CONTROL_SET) if (e.tier === "cream") expect(CREAM).toContain(e.key);
  });
  it("every custom candidate has a reason", () => {
    for (const e of CONTROL_SET) if (e.customCandidate) expect(e.why.trim().length).toBeGreaterThan(0);
  });
  it("every CURATED key outside the top 100 is in the extras", () => {
    const top = new Set<string>(CONTROL_SET.map((e) => e.key));
    const extras = new Set<string>(CONTROL_SET_EXTRAS.map((e) => e.key));
    for (const k of Object.keys(CURATED)) if (!top.has(k)) expect(extras.has(k)).toBe(true);
    expect(CONTROL_SET_EXTRAS.every((e) => e.rank === 0)).toBe(true);
  });
});
