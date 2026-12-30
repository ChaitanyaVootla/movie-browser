import { describe, expect, it } from "vitest";
import { Strand } from "./strand";

describe("a strand of gum", () => {
  it("gets thinner the further it is pulled, but never vanishes", () => {
    const q = new Strand({ x: 0, y: 0 }, { x: 20, y: 0 }, 1);
    const short = q.thin;
    q.hold(700, 0);
    expect(q.thin).toBeLessThan(short);
    expect(q.thin).toBeGreaterThanOrEqual(1.25);
  });
  it("hangs for a moment after a fast stroke, sags, and always runs home", () => {
    const q = new Strand({ x: 0, y: 0 }, { x: 420, y: 60 }, 1);
    for (let i = 0; i < 48; i++) q.step(1 / 60, false);
    expect(q.length).toBeGreaterThan(400);
    expect(q.sag).toBeGreaterThan(40);
    let frames = 48;
    while (q.step(1 / 60, false) && frames < 1000) frames++;
    expect(q.done).toBe(true);
    expect(frames / 60).toBeLessThan(3);
  });
  it("stays as long as the hand holds it", () => {
    const q = new Strand({ x: 0, y: 0 }, { x: 100, y: 0 }, 1);
    for (let i = 0; i < 600; i++) expect(q.step(1 / 60, true)).toBe(true);
    expect(q.end).toEqual({ x: 100, y: 0 });
  });
});
