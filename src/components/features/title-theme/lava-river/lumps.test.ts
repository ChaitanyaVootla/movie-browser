import { describe, expect, it } from "vitest";
import { Lumps, MOST_LUMPS, type Lump } from "./lumps";

/** Always the same row of numbers. */
function numbers() {
  let n = 7;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}

describe("Lumps", () => {
  it("throws lumps up, cools them and drops every one back into the river", () => {
    const down: Lump[] = [];
    const lumps = new Lumps(numbers(), 1, 900, (l) => down.push(l));
    lumps.throw(400, 400, 6, 120, 0.4, [4, 14]);
    const hot = Math.max(...lumps.list.map((l) => l.heat));
    let top = 400;
    let seconds = 0;
    while (lumps.step(1 / 60) && seconds < 5) {
      top = Math.min(top, ...lumps.list.map((l) => l.y));
      seconds += 1 / 60;
    }
    expect(top).toBeLessThan(360);
    expect(top).toBeGreaterThan(400 - 125);
    expect(down).toHaveLength(6);
    expect(seconds).toBeLessThan(2);
    expect(Math.max(...down.map((l) => l.heat))).toBeLessThan(hot);
  });

  it("never holds more than the shader takes, and none is left where the people begin", () => {
    const lumps = new Lumps(numbers(), 1, 500, () => {});
    lumps.throw(520, 400, MOST_LUMPS + 9, 80, 0, [4, 14]);
    expect(lumps.list).toHaveLength(MOST_LUMPS);
    expect(lumps.values()).toHaveLength(MOST_LUMPS * 4);
    expect(lumps.flings()).toHaveLength(MOST_LUMPS * 2);
    expect(lumps.values().filter((_, i) => i % 4 === 2).every((r) => r === 0)).toBe(true);
  });
});
