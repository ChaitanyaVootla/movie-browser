import { describe, expect, it } from "vitest";
import { Case, windowAt } from "./building";

describe("the building on wheels", () => {
  it("stands still until somebody pulls it", () => {
    expect(new Case().step(0.1)).toBe(false);
  });
  it("tips on its wheels, knocks back and rolls home", () => {
    const c = new Case();
    c.hand = { x: -0.1, tilt: 0.35 };
    c.step(0.6);
    expect(c.tilt).toBeGreaterThan(0.3);
    expect(c.x).toBeLessThan(-0.08);
    c.hand = null;
    let knocked = 0;
    let moving = true;
    for (let i = 0; i < 480 && moving; i++) {
      moving = c.step(1 / 60);
      knocked = Math.max(knocked, c.knock);
    }
    expect(moving).toBe(false);
    expect(knocked).toBeGreaterThan(1);
    expect([c.x, c.tilt, c.y]).toEqual([0, 0, 0]);
  });
  it("knows its windows", () => {
    expect(windowAt(-0.2, 0.12)).toBe(0);
    expect(windowAt(0.2, 0.7)).toBe(44);
    expect(windowAt(0.3, 0.3)).toBe(-1);
  });
});
