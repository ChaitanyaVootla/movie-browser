import { describe, expect, it } from "vitest";
import { PART, restAt, throwParts } from "./parts";
import { glowOf, grown } from "./rewind-blast";
import { FASTEST, REST } from "./time";

const foot = { x: 590, y: 496 };
const title = { left: 42, top: 122, width: 512, height: 186 };

describe("what the blast sends up", () => {
  it("is the same for the same throw, and leaves the title free of large pieces at rest", () => {
    for (const seed of [1, 42, 4711]) {
      const a = throwParts(seed, foot, 464, 1, [title]);
      expect(a.clods).toEqual(throwParts(seed, foot, 464, 1, [title]).clods);
      expect(a.clods.length / PART).toBeLessThanOrEqual(200);
      expect(a.sand.length / PART).toBeLessThanOrEqual(1200);
      for (let i = 0; i < a.clods.length; i += PART) {
        const [x, y, z, size, , , heavy] = a.clods.subarray(i, i + PART);
        if (size <= 5) continue;
        const [px, py] = restAt(foot, 464, [x, y, z], heavy);
        expect(px > title.left && px < title.left + title.width && py > title.top && py < title.top + title.height).toBe(false);
      }
    }
  });

  it("opens and glows without a jump, also at the top speed of time", () => {
    const step = FASTEST / 60;
    const light = (tau: number) => glowOf({ x: 0, y: 0, reach: 1, throw: 1, tau, rain: 0, near: 0 }) * grown(tau);
    for (let t = 0; t < 3; t += step) expect(Math.abs(light(t + step) - light(t))).toBeLessThan(0.2);
    expect(grown(0)).toBe(0);
    expect(grown(REST)).toBeCloseTo(1, 5);
  });
});
