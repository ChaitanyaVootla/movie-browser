import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { placePlans } from "./layout";
import { CUT, drawPlans, isOpen, LAYERS, LINE_FLOATS, WAY } from "./lines";
import { Plans } from "./plans";

const base = {
  width: 1440, height: 540, phone: false, ink: { left: 48, top: 210, width: 500, height: 92 }, texts: [], people: [], corner: { x: 0, y: 0 },
  still: { left: 480, top: 0, width: 960, height: 540 },
};

describe("stolen-plans", () => {
  it("draws the same station every time, of numbers only, with the hull open towards us", () => {
    const lines = drawPlans(createRng(77));
    expect(lines).toEqual(drawPlans(createRng(77)));
    expect(lines.every(Number.isFinite)).toBe(true);
    expect(lines.length / LINE_FLOATS).toBeGreaterThan(8000);
    expect(isOpen(0, 0)).toBe(true);
    expect(isOpen(Math.PI * 2 + (CUT.from + CUT.to) / 2, 0.2)).toBe(true);
    expect(isOpen(Math.PI, 0)).toBe(false);
  });
  it("leads one line from the hull to the core", () => {
    const lines = drawPlans(createRng(77));
    const way: number[] = [];
    for (let i = 0; i < lines.length; i += LINE_FLOATS) if (lines[i + 3] === LAYERS.way) way.push(lines[i + 7]);
    expect(way).toEqual([...way].sort((a, b) => a - b));
    expect(WAY[WAY.length - 1]).toEqual([0, 0, 0]);
  });
  it("stands beside the title and clear of the hero's soft lower edge", () => {
    const s = placePlans(base);
    expect(s.cx - s.r).toBeGreaterThan(base.ink.left + base.ink.width - 40);
    expect(s.cy + s.r).toBeLessThan(base.height - 60);
  });
  it("comes back whole after the third click and then rests", () => {
    const p = new Plans(placePlans(base), createRng(1));
    p.step(0, 1);
    p.click(3, 700, 200);
    let moving = true;
    for (let t = 1; t < 40; t += 0.05) moving = p.step(0.05, t);
    expect(moving).toBe(false);
    expect([p.built, p.power, p.flare, p.fly, p.way]).toEqual([1, 1, 0, 0, 0]);
  });
});
