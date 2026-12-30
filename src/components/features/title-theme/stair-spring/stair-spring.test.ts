import { describe, expect, it } from "vitest";
import { GATHER, PILE, place, resting, round, stands, stepping, Swing, TURNS } from "./walk";

const size = { radius: 26, thick: 1.2, ceiling: 60 };
const [a, b, c] = [{ x: 90, y: 200 }, { x: 220, y: 202 }, { x: 350, y: 222 }];

describe("stair spring", () => {
  it("stands on both feet at rest, also with its very ends", () => {
    const p = resting(a, b);
    expect(place(p, 0, size)).toEqual(a);
    expect(place(p, 1, size)).toEqual(b);
    expect(place(p, 0.5, size).y).toBeLessThan(140);
  });

  it("walks without a jump: every step begins and ends as an arch and turns over in one pile", () => {
    const [first, last] = [stepping(a, b, c, 0), stepping(a, b, c, 1)];
    expect(first.pose).toMatchObject({ a: PILE, b: expect.closeTo(PILE), lo: 0, hi: Math.PI });
    expect(last.pose).toMatchObject({ from: b, to: c, b: expect.closeTo(PILE), lo: 0 });
    expect(last.pose.hi).toBeCloseTo(Math.PI);
    expect(last.pose.a).toBeCloseTo(PILE);
    for (let t = 0; t < 1; t += 0.005) {
      const [p, q] = [stepping(a, b, c, t), stepping(a, b, c, t + 0.005)];
      for (const u of [0, 0.2, 0.5, 0.8, 1]) {
        const at = (s: typeof p) => place(s.pose, s.back ? 1 - u : u, size);
        expect(Math.hypot(at(p).x - at(q).x, at(p).y - at(q).y)).toBeLessThan(26);
      }
    }
    expect(place(stepping(a, b, c, GATHER - 1e-6).pose, 0, size).y).toBeCloseTo(b.y - TURNS * size.thick, 0);
  });

  it("finds the flat tops and goes once round the title", () => {
    const ink = { left: 48, top: 200, width: 500, height: 124 };
    const tops = new Float32Array(500).fill(4);
    tops.fill(60, 0, 45);
    expect(stands(tops, ink, 26).every((p) => Math.abs(p.y - 204) < 8)).toBe(true);
    const [s, e] = [round(ink, 300, 0, 20), round(ink, 300, 1, 20)];
    expect(Math.hypot(s.x - e.x, s.y - e.y)).toBeLessThan(1);
  });

  it("swings out and comes to rest", () => {
    const swing = new Swing();
    swing.push(0.5, 0.2, 500, 500);
    let t = 0;
    while (swing.step(1 / 60) && t < 20) t += 1 / 60;
    expect(t).toBeGreaterThan(0.6);
    expect(t).toBeLessThan(7);
  });
});
