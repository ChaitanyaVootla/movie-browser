import { describe, expect, it } from "vitest";
import { drift, makeSplash, MOST, pieces, push, seen, THROWN } from "./splash";

const free = () => true;
const place = { x: 48, y: 150, k: 1 };
const drawn = (s: ReturnType<typeof makeSplash>, t: number) => {
  const [ends, sizes] = [new Float32Array(MOST * 4), new Float32Array(MOST * 2)];
  const n = pieces(s, t, 0, 0, place, ends, sizes);
  return { n, ends: Array.from(ends), sizes: Array.from(sizes) };
};

describe("the splash", () => {
  it("fits into the shader's list, with room left for what the hand throws", () => {
    for (const phone of [false, true]) {
      const { n, ends, sizes } = drawn(makeSplash(phone, true, 150, free), 0);
      expect(n).toBeLessThanOrEqual(MOST - THROWN);
      expect(n).toBeGreaterThan(55);
      expect([...ends, ...sizes].every(Number.isFinite)).toBe(true);
    }
  });

  it("falls out of the picture and hangs exactly as before when time is taken back", () => {
    const s = makeSplash(false, true, 150, free);
    const before = drawn(s, 0);
    const fallen = drawn(s, 1.25);
    for (let i = 0; i < fallen.n; i++) expect(fallen.ends[i * 4 + 1]).toBeGreaterThan(540);
    expect(drawn(s, 0)).toEqual(before);
  });

  it("gives way to the hand, comes to a halt and finds its place again", () => {
    const { beads } = makeSplash(false, true, 150, free);
    const [x, y] = seen(beads[6], 0, 0, 0, 360);
    push(beads, 0, 0, 0, x, y + 10, 300, 0, 80, 200);
    let n = 0;
    while (drift(beads, 1 / 60, false) && n < 900) n++;
    expect(n).toBeLessThan(200);
    expect(beads[6].ox).toBeGreaterThan(20);
    while (drift(beads, 1 / 60, true) && n < 2000) n++;
    expect(n).toBeLessThan(1200);
    expect(beads.every((b) => b.ox === 0 && b.oy === 0)).toBe(true);
  });
});
