import { describe, expect, it } from "vitest";
import { acorn, NUT_EACH } from "./acorn";
import { blockAt, browOf, buildWall, EACH, MOST, step, STEPS, topAt } from "./wall";

const wide = {
  width: 1440, height: 540, phone: false, ink: { left: 48, top: 218, width: 500, height: 106 }, texts: [], still: { left: 480, top: 0, width: 960, height: 540 },
  people: [{ x: 1190, y: 30 }, { x: 950, y: 130 }, { x: 1110, y: 380 }], corner: { x: 0, y: 0 },
};
const area = (e: readonly { x: number; y: number }[]) => Math.abs(e.reduce((t, p, i) => t + p.x * e[(i + 1) % e.length].y - e[(i + 1) % e.length].x * p.y, 0)) / 2;

describe("glacier-nut", () => {
  it("breaks the glacier into blocks that fill it without gaps", () => {
    const wall = buildWall(wide, 540);
    expect(wall.blocks.length).toBeGreaterThan(25);
    expect(wall.blocks.length).toBeLessThan(MOST);
    expect(wall.data.every(Number.isFinite)).toBe(true);
    expect(Math.max(...wall.list)).toBeLessThan(wall.data.length / EACH);
    // Every edge inside belongs to two blocks.
    const seen = new Map<string, number>();
    for (const b of wall.blocks) for (const p of b.edge) seen.set(`${p.x.toFixed(1)} ${p.y.toFixed(1)}`, (seen.get(`${p.x.toFixed(1)} ${p.y.toFixed(1)}`) ?? 0) + 1);
    expect([...seen.values()].filter((n) => n > 1).length / seen.size).toBeGreaterThan(0.5);
    for (const b of wall.blocks) expect(area(b.edge)).toBeGreaterThan(1500);
  });

  it("slopes from the top left down to its foot before him", () => {
    const wall = buildWall(wide, 540);
    expect(topAt(wall, 1440, 200)).toBeLessThan(40);
    expect(topAt(wall, 1440, 700)).toBeGreaterThan(120);
    expect(topAt(wall, 1440, 1100)).toBeGreaterThan(540);
    const brow = browOf(wall, 1440, 540);
    for (let i = 1; i < STEPS; i++) expect(Math.abs(brow[i * 2 + 1] - brow[i * 2 - 1])).toBeLessThan(12);
  });

  it("gives, holds, and closes again; a loose block falls out of sight", () => {
    const wall = buildWall(wide, 540);
    const run = () => {
      for (let i = 0; i < 400; i++) if (!step(wall, 1 / 60, 1, 540)) return true;
      return false;
    };
    const b = blockAt(wall, 640, 330);
    b.to = [9, 4, 3, 0.05, 0, 0];
    expect(run()).toBe(true);
    expect(b.at).toEqual(b.to);
    b.to = [0, 0, 0, 0, 0, 0];
    expect(run()).toBe(true);
    expect(b.at).toEqual([0, 0, 0, 0, 0, 0]);
    b.free = true;
    expect(run()).toBe(true);
    expect(b.y + b.at[1]).toBeGreaterThan(540 + wall.size);
  });

  it("turns a whole acorn", () => {
    const { data, list } = acorn();
    expect(Math.max(...list)).toBeLessThan(data.length / NUT_EACH);
    for (let i = 0; i < data.length; i += NUT_EACH) expect(Math.hypot(data[i + 3], data[i + 4], data[i + 5])).toBeCloseTo(1, 4);
  });
});
