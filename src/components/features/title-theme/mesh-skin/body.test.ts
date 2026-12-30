import { describe, expect, it } from "vitest";
import { createBody, moveBody } from "./body";

describe("mesh-skin body", () => {
  it("comes to the hand, the others behind it, and rests there", () => {
    const parts = createBody({ x: 300, y: 100 }, 4);
    let t = 0;
    while (moveBody(parts, { x: 120, y: 240, pull: 6 }, 1 / 60, 1) && t < 10) t += 1 / 60;
    expect(t).toBeLessThan(5);
    expect(Math.hypot(parts[0].x - 120, parts[0].y - 240)).toBeLessThan(1.5);
    for (let i = 1; i < parts.length; i++) expect(Math.hypot(parts[i].x - parts[i - 1].x, parts[i].y - parts[i - 1].y)).toBeLessThan(40);
  });
  it("does not run wild after a long frame", () => {
    const parts = createBody({ x: 0, y: 0 }, 4);
    for (let i = 0; i < 40; i++) moveBody(parts, { x: 500, y: 0, pull: 9 }, 0.25, 1);
    for (const p of parts) expect(Math.abs(p.x)).toBeLessThan(700);
  });
});
