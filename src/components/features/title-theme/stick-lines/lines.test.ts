import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { answer, even, garland, lengthOf, Lines, STEP, wreath } from "./lines";

const straight = Array.from({ length: 12 }, (_, i) => ({ x: 100 + i * 30, y: 200 }));

describe("stick lines", () => {
  it("walks a path in even steps", () => {
    const p = even(straight);
    for (let i = 1; i < p.length; i++) expect(Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y)).toBeCloseTo(STEP, 1);
  });

  it("answers a line by winding round it, and a dot with a curl", () => {
    const a = answer(straight, createRng(2), 1);
    expect(lengthOf(a)).toBeGreaterThan(lengthOf(straight));
    const beside = a.slice(0, 40).map((p) => p.y - 200);
    expect(Math.min(...beside)).toBeLessThan(-10);
    expect(Math.max(...beside)).toBeGreaterThan(10);
    const dot = answer([{ x: 50, y: 50 }, { x: 52, y: 50 }], createRng(2), 1);
    expect(dot.length).toBeGreaterThan(20);
    expect(dot.every((p) => Math.hypot(p.x - 50, p.y - 50) < 90)).toBe(true);
  });

  it("winds a wreath that closes and stays inside the picture", () => {
    const frame = { left: 27, top: 120, width: 620, height: 397 };
    const w = wreath(frame, [80, 200, 90, 40], (p) => Math.max(8, Math.min(27, (Math.min(p.x, 540 - p.y) - 4) * 0.66)));
    expect(w.every((p) => p.x > 0 && p.y > 0 && p.y < 540)).toBe(true);
    expect(Math.hypot(w[0].x - w[w.length - 1].x, w[0].y - w[w.length - 1].y)).toBeLessThan(60);
    expect(lengthOf(w)).toBeGreaterThan(2 * (frame.width + frame.height) * 0.9);
  });

  it("draws to the end, leaves out what is not free, and the wind takes it all but what stays", () => {
    const lines = new Lines();
    lines.whole(even(straight), 6, Infinity);
    const always = lines.list.length;
    lines.draw(garland({ x: 300, y: 200 }, 200, 100, 0, -3, 6, 30), 6, 0.2, 2, 6);
    let t = 0;
    let most = 0;
    for (; t < 12; t += 1 / 60) {
      const busy = lines.step(t, 1 / 60, () => undefined, (p) => p.x > 200);
      most = Math.max(most, lines.list.length);
      if (t > 4 && t < 4.5) expect(busy).toBe(false);
    }
    expect(most).toBeGreaterThan(always + 50);
    expect(lines.list).toHaveLength(always);
    expect(lines.drawing).toBe(false);
  });
});
