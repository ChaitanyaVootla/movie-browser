import { describe, expect, it } from "vitest";
import { createRig, hookAt, shove, stepRig, type RigShape } from "./motion";

const shape: RigShape = {
  hooks: [{ x: -70, y: -40 }, { x: 45, y: -40 }],
  ties: [{ x: -86, y: -170 }, { x: 66, y: -170 }],
  mouth: { x: 125, y: -30 },
};
describe("the guitar on its cords", () => {
  it("hangs still where it was put", () => {
    const r = createRig();
    for (let i = 0; i < 120; i++) expect(stepRig(r, shape, 1 / 60, null)).toBe(false);
    expect(Math.abs(r.x.x) + Math.abs(r.y.x) + Math.abs(r.a.x)).toBeLessThan(1e-6);
  });
  it("kicks back while it burns, never far over the title, and comes to rest again", () => {
    const r = createRig();
    let back = 0;
    let moving = true;
    for (let i = 0; i < 60 * 20 && moving; i++) {
      // The longest roar there is, in the hardest gust.
      moving = stepRig(r, shape, 1 / 60, i < 220 ? shove(1.5, 1, i / 60, 1) : null) || i < 220;
      back = Math.min(back, r.x.x);
    }
    expect(back).toBeLessThan(-8);
    expect(back).toBeGreaterThan(-90);
    expect(moving).toBe(false);
    expect(Math.abs(r.x.x)).toBeLessThan(1);
  });
  it("kicks a small guitar less, in pixels", () => {
    expect(shove(1, 0, 0.2, 0.4).fx).toBeCloseTo(0.4 * shove(1, 0, 0.2, 1).fx);
    expect(shove(0, 0, 3, 1)).toMatchObject({ spin: 0 });
  });
  it("turns its hooks with it", () => {
    const h = hookAt(shape, 1, 10, 0, Math.PI / 2);
    expect(h.x).toBeCloseTo(50);
    expect(h.y).toBeCloseTo(45);
  });
});
