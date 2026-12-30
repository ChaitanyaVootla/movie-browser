import { describe, expect, it } from "vitest";
import { BENDS, LETTERS, PIECES, pieces } from "./letters";
import { Soft } from "./soft";

const make = () => new Soft(LETTERS, 50, 80, 240, 330, () => 0.5);
const run = (s: Soft, seconds: number) => {
  let on = true;
  for (let t = 0; t < seconds; t += 1 / 60) on = s.step(1 / 60);
  return on;
};

describe("letters full of air", () => {
  it("stand still until somebody pushes them, and come back exactly", () => {
    const s = make();
    const home = Array.from(s.x);
    expect(s.step(1 / 60)).toBe(false);
    s.push(200, 150, 120, 600);
    run(s, 0.08);
    expect(Math.max(...home.map((x, i) => Math.abs(x - s.x[i])))).toBeGreaterThan(4);
    expect(run(s, 8)).toBe(false);
    expect(Array.from(s.x)).toEqual(home);
  });

  it("sink without air, never below the texts, and rise again", () => {
    const s = make();
    const top = () => Math.min(...Array.from(s.y));
    const up = top();
    s.bags.forEach((_, i) => s.fill(i, 0.03, 13));
    run(s, 1.4);
    expect(top()).toBeGreaterThan(up + 60);
    s.bags.forEach((_, i) => s.fill(i, 1, 70, 1));
    let low = 0;
    for (let i = 0; i < 600; i++) {
      s.step(1 / 60);
      low = Math.max(low, ...Array.from(s.y));
    }
    expect(low).toBeLessThan(330);
    expect(s.quiet).toBe(true);
  });

  it("are drawn as unbroken lines", () => {
    const s = make();
    const { lines, along, ends } = pieces(s.x, s.y, s.bags.map((b) => b.first));
    expect(lines).toHaveLength(PIECES * 4);
    expect(along).toHaveLength(PIECES);
    expect(ends).toHaveLength(LETTERS.length);
    expect(ends[ends.length - 1]).toBe(PIECES);
    let k = 0;
    for (const b of BENDS) {
      for (let i = 1; i < b.pieces; i++) expect(lines.slice((k + i) * 4, (k + i) * 4 + 2)).toEqual(lines.slice((k + i) * 4 - 2, (k + i) * 4));
      k += b.pieces;
    }
  });
});
