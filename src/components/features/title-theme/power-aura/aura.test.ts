import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { Aura, outline, REST, STONES, TONGUES } from "./aura";

const ink = { left: 50, top: 150, width: 500, height: 160 };
/** Px to the title's box, negative inside. */
const toBox = (x: number, y: number) => {
  const [dx, dy] = [Math.max(ink.left - x, x - ink.left - ink.width), Math.max(ink.top - y, y - ink.top - ink.height)];
  return dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy);
};
const make = () => new Aura(ink, [outline(ink, toBox, 6, -1), outline(ink, toBox, 6, 1)], 460, [20, 600, 680].map((x) => ({ x, low: 430, high: 120, size: 20 })), 170, createRng(3), (_x, wild) => 14 - 500 * wild);
const run = (a: Aura, seconds: number) => {
  let moving = true;
  for (let i = 0; i < seconds * 60; i++) moving = a.step(1 / 60);
  return moving;
};

describe("power-aura", () => {
  it("roots the fire on the outline, from under the title to its top", () => {
    const line = outline(ink, toBox, 6, 1);
    expect(line[0].y).toBeGreaterThan(ink.top + ink.height);
    expect(line[line.length - 1].y).toBeLessThan(ink.top);
    for (const p of line) expect(toBox(p.x, p.y)).toBeLessThan(30);
  });

  it("comes to rest, at the strength it rests at", () => {
    const a = make();
    a.wake(3);
    expect(run(a, 1)).toBe(true);
    expect(run(a, 12)).toBe(false);
    expect(a.power).toBeCloseTo(REST, 1);
    const was = JSON.stringify(a.drawn);
    run(a, 1);
    expect(JSON.stringify(a.drawn)).toBe(was);
  });

  it("lifts stones when it is charged and drops them when it goes out", () => {
    const a = make();
    a.wake(20);
    a.toPower = 1.3;
    run(a, 3);
    const up = Math.max(...a.stones.map((s) => s.y));
    a.toPower = 0;
    run(a, 4);
    expect(Math.min(...a.stones.map((s) => s.y))).toBeGreaterThan(up);
    expect(a.stones.every((s) => s.y > 430)).toBe(true);
  });

  it("draws twelve pictures a second, not sixty", () => {
    const a = make();
    let drawings = 0;
    a.redrawn = () => drawings++;
    a.wake(9);
    run(a, 2);
    expect(drawings).toBeGreaterThanOrEqual(22);
    expect(drawings).toBeLessThanOrEqual(25);
  });

  it("keeps its tips in the picture at rest and lets them out of the top when it is charged", () => {
    const a = make();
    const tips = () => a.drawn.at.filter((_, i) => i % 4 === 1).map((y, i) => y + a.drawn.at[i * 4 + 3]);
    a.wake(9);
    run(a, 3);
    expect(Math.min(...tips())).toBeGreaterThan(0);
    a.toPower = 1.5;
    run(a, 3);
    expect(tips().filter((y) => y < 0).length).toBeGreaterThan(8);
  });

  it("fills its uniforms with numbers", () => {
    const f = make().drawn;
    expect(f.at).toHaveLength(TONGUES * 4);
    expect(f.how).toHaveLength(TONGUES * 4);
    expect([...f.at, ...f.how].every(Number.isFinite)).toBe(true);
    expect(make().stones).toHaveLength(STONES);
  });
});
