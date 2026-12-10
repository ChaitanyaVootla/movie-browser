import { describe, expect, it } from "vitest";
import { ledgeLevel } from "./ledge";

describe("ledgeLevel", () => {
  const ink = { left: 100, top: 50, width: 200, height: 40 };
  const tops = new Float32Array(100).fill(Infinity);
  for (let i = 10; i < 40; i++) tops[i] = 6; // a letter whose top is 6 px down (12 on screen at 2x)
  for (let i = 60; i < 90; i++) tops[i] = 2;
  tops[20] = 0; // a speck

  it("rests on the letters under the base, in layer space", () => {
    expect(ledgeLevel(tops, ink, 120, 180)).toBeCloseTo(50 + 6 * 2);
    expect(ledgeLevel(tops, ink, 220, 280)).toBeCloseTo(50 + 2 * 2);
  });
  it("share 0 takes the highest pixel, the default ignores a speck", () => {
    expect(ledgeLevel(tops, ink, 120, 180, 0)).toBeCloseTo(50);
    expect(ledgeLevel(tops, ink, 120, 180, 0.12)).toBeCloseTo(62);
  });
  it("is null with no letters under the base or no tops", () => {
    expect(ledgeLevel(tops, ink, 200, 216)).toBeNull();
    expect(ledgeLevel(null, ink, 120, 180)).toBeNull();
    expect(ledgeLevel(tops, ink, 900, 990)).toBeNull();
  });
});
