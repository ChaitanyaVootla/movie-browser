import { describe, expect, it } from "vitest";
import { titleOf, toTitle } from "./title";

const ink = { left: 48, top: 267, width: 500, height: 57 };
const desktop = { ink, phone: false, width: 1440, people: [{ x: 1030, y: 540 }, { x: 1090, y: 200 }] };

describe("the title in two lines", () => {
  it("stands where the logo stands, is at least a third as high as the hero, and ends before the man", () => {
    const { box } = titleOf(desktop);
    expect(box.top + box.height).toBe(ink.top + ink.height);
    expect(box.height).toBeGreaterThan(540 * 0.35);
    const narrow = titleOf({ ...desktop, width: 820, people: [{ x: 420, y: 250 }] }).box;
    expect(narrow.left + narrow.width).toBeLessThan(420);
  });

  it("measures the logo picture in its own scale", () => {
    const t = titleOf(desktop);
    const [a, b] = t.lines;
    // A picture that is one block from its left end to its right one, as high as the logo.
    const flat = (x: number) => Math.max(ink.left - x, x - ink.left - ink.width);
    expect(toTitle(t, flat, a.to.left + 40, a.to.top + 10)).toBeCloseTo(-40, 1);
    expect(toTitle(t, flat, b.to.left + b.to.width + 30, b.to.top + 20)).toBeGreaterThan(10);
  });
});
