import { describe, expect, it } from "vitest";
import { BOXES, pick, ringAt, TANK } from "./city";

describe("the city he hears", () => {
  it("carries the still's rings on: measured at 256, 390, 567 and 792 of 1280 px", () => {
    [256, 390, 567, 792].forEach((px, i) => expect(ringAt(i + 1) * 1280, `ring ${i + 1}`).toBeCloseTo(px, -1));
  });

  it("finds the nearest house under the hand, and the far air where there is none", () => {
    const wall = BOXES[1];
    const [x, y, z] = pick(-1.2 / 3, 0.5 / 3);
    expect(z).toBeCloseTo(wall.z0, 5);
    expect(x).toBeCloseTo(-1.2, 5);
    expect(y).toBeLessThan(wall.top);
    expect(pick(0.02, 0.9)[2]).toBe(6);
  });

  it("stands the tank on a roof", () => {
    const roof = BOXES.find((b) => TANK.x - TANK.r > b.x0 && TANK.x + TANK.r < b.x1 && TANK.z - TANK.r > b.z0 && TANK.z + TANK.r < b.z1);
    expect(roof?.top).toBeLessThan(TANK.y0);
  });
});
