import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { Marionettes, type Place } from "./marionettes";
import { PIECES } from "./pieces";

const AT: Place = { left: 48, top: 93, k: 1, above: -37, floor: 307 };
const run = (m: Marionettes, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) m.step(1 / 60);
};

describe("the letters on strings", () => {
  it("are cut without overlaps in a line", () => {
    for (const p of PIECES) for (const [y, l, r] of p.rows) expect(r, `${y}`).toBeGreaterThan(l);
    for (const p of PIECES) expect(p.holes[0][0]).toBeLessThan(p.holes[1][0]);
  });

  it("hang straight, near their place in the title, and come to rest", () => {
    const m = new Marionettes(AT, createRng(7));
    m.blocks.forEach((b, i) => {
      const [l, t, r, bottom] = PIECES[i].box;
      expect(Math.abs(b.turn)).toBeLessThan(0.09);
      expect(Math.abs(b.x - AT.left - (l + r) / 2)).toBeLessThan(26);
      expect(Math.abs(b.y - AT.top - (t + bottom) / 2)).toBeLessThan(7);
    });
    run(m, 4);
    expect(m.moving).toBe(false);
  });

  it("lie on the ledge when the strings are let go, and hang again as before", () => {
    const m = new Marionettes(AT, createRng(7));
    const before = m.blocks.map((b) => b.y);
    for (const b of m.blocks) for (const l of b.strings) l.lift = -110;
    m.wake();
    run(m, 2.5);
    for (const b of m.blocks) {
      expect(b.strings.some((l) => l.slack > 0)).toBe(true);
      expect(b.y).toBeLessThan(AT.floor);
    }
    expect(m.blocks[8].y - before[8]).toBeGreaterThan(50);
    for (const b of m.blocks) for (const l of b.strings) l.lift = 0;
    m.wake();
    run(m, 9);
    m.blocks.forEach((b, i) => expect(Math.abs(b.y - before[i])).toBeLessThan(3));
    expect(m.moving).toBe(false);
  });
});
