import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { buildPhone, Coin, HOOK, Line } from "./phone";

describe("the payphone", () => {
  it("fits 16 bit indices and has no broken numbers", () => {
    const s = buildPhone();
    expect(s.at.length / 12).toBeLessThan(65536);
    expect(s.at.every(Number.isFinite)).toBe(true);
  });
  it("hangs still on its hook", () => {
    const line = new Line();
    line.step(1);
    expect(line.step(0.1)).toBe(false);
  });
  it("swings on its cord above the ground and comes to rest, and goes back on the hook", () => {
    const line = new Line();
    line.drop(1);
    let low = 9;
    let wide = 0;
    let rest = 0;
    for (let t = 0; t < 40 && !rest; t += 1 / 60) {
      if (!line.step(1 / 60)) rest = t;
      low = Math.min(low, line.p[line.p.length - 1][1]);
      wide = Math.max(wide, Math.abs(line.p[line.p.length - 1][0] - HOOK[0]));
    }
    expect(low).toBeGreaterThan(0.04);
    expect(wide).toBeGreaterThan(0.08);
    expect(rest).toBeGreaterThan(1.5);
    line.hang();
    for (let i = 0; i < 240; i++) line.step(1 / 60);
    expect(line.p[line.p.length - 1][1]).toBeCloseTo(HOOK[1] + 0.15, 2);
  }, 30_000);
  it("lets coins fall, lie flat, and roll to where they are called", () => {
    const c = new Coin([0, 1, 0.3], [0.3, 0, 0.6], 1, createRng(3));
    let t = 0;
    while (c.step(1 / 60) && t < 12) t += 1 / 60;
    expect(t).toBeLessThan(8);
    expect(c.lean).toBeCloseTo(Math.PI / 2, 1);
    c.goal = [1.2, 0, -0.5];
    for (let i = 0; i < 400 && !c.gone; i++) c.step(1 / 60);
    expect(c.gone).toBe(1);
  });
});
