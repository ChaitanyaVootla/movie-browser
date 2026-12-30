import { describe, expect, it } from "vitest";
import { AJAR, Lid, placeChest, WIDEST } from "./chest";

const run = (lid: Lid, seconds: number) => {
  let hit = 0;
  for (let t = 0; t < seconds; t += 1 / 60) hit = Math.max(hit, lid.step(1 / 60));
  return hit;
};

describe("the lid of the chest", () => {
  it("jumps from a blow inside, falls shut with a hit and comes to rest", () => {
    const lid = new Lid();
    lid.blow(1.4);
    lid.step(1 / 60);
    expect(lid.angle).toBeGreaterThan(AJAR);
    expect(run(lid, 2)).toBeGreaterThan(0.35);
    expect(lid.resting()).toBe(true);
  });
  it("follows a hand up to its widest and slams when it is let go", () => {
    const lid = new Lid();
    lid.held = 9;
    run(lid, 2);
    expect(lid.angle).toBeGreaterThan(1);
    expect(lid.angle).toBeLessThanOrEqual(WIDEST);
    lid.held = null;
    expect(run(lid, 3)).toBeGreaterThan(2);
    expect(lid.angle).toBe(AJAR);
  });
  it("does not run away in one long frame", () => {
    const lid = new Lid();
    lid.blow(30);
    lid.step(5);
    expect(lid.angle).toBeLessThanOrEqual(WIDEST);
  });
});

describe("where the chest stands", () => {
  it("keeps it whole in the hero at every width, clear of its lowest edge", () => {
    for (const [width, height, still] of [
      [1440, 540, { left: 480, top: 0, width: 960, height: 540 }],
      [820, 660, { left: 0, top: 0, width: 820, height: 660 }],
      [390, 483, { left: 0, top: 0, width: 390, height: 219 }],
    ] as const) {
      const c = placeChest({ width, height, still } as Parameters<typeof placeChest>[0]);
      expect(c.x - c.unit * 1.2).toBeGreaterThan(0);
      expect(c.x + c.unit * 1.2).toBeLessThan(width);
      expect(c.y + c.unit * 0.3).toBeLessThan(height - (width > 600 ? 30 : 0));
    }
  });
});
