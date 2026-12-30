import { describe, expect, it } from "vitest";
import { MOST_SMEARS, Smears } from "./smears";

describe("smears", () => {
  it("one long jump of a fast hand leaves marks all along it", () => {
    const s = new Smears(40, 50);
    s.draw({ x: 0, y: 0 }, { x: 400, y: 0 });
    expect(s.list).toHaveLength(10);
    expect(s.list.every((m) => m.dx === 50)).toBe(true);
  });

  it("scribbling on one spot stays bounded, and all of it runs back", () => {
    const s = new Smears(40, 50);
    for (let i = 0; i < 400; i++) s.draw({ x: 100 + (i % 2) * 18, y: 50 }, { x: 100 + ((i + 1) % 2) * 18, y: 50 });
    expect(s.list.length).toBeLessThanOrEqual(2);
    expect(Math.max(...s.list.map((m) => Math.abs(m.dx)))).toBeLessThanOrEqual(50);
    let steps = 0;
    while (s.step(1 / 60) && steps < 1000) steps++;
    expect(steps).toBeLessThan(200);
  });

  it("never holds more than the uniform", () => {
    const s = new Smears(40, 50);
    s.draw({ x: 0, y: 0 }, { x: 9000, y: 0 });
    s.draw({ x: 0, y: 200 }, { x: 900, y: 200 });
    expect(s.list).toHaveLength(MOST_SMEARS);
    expect(s.numbers()).toHaveLength(MOST_SMEARS * 4);
  });
});
