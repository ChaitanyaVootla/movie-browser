import { describe, expect, it } from "vitest";
import { besides } from "./sugar-icing";

describe("besides", () => {
  it("keeps a place that is free", () => {
    expect(besides(10, 20, 100, () => true)).toEqual({ x: 10, y: 20 });
  });
  it("goes to the nearest free place", () => {
    const p = besides(100, 100, 200, (x) => x > 130);
    expect(p.x).toBeGreaterThan(130);
    expect(Math.hypot(p.x - 100, p.y - 100)).toBeLessThan(45);
  });
  it("stays where it was clicked when nothing is free", () => {
    expect(besides(5, 5, 40, () => false)).toEqual({ x: 5, y: 5 });
  });
});
