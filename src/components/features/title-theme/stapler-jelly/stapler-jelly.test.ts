import { describe, expect, it } from "vitest";

import { Jiggle } from "./jiggle";
import { TableCamera } from "./table";

const run = (jelly: Jiggle, seconds: number) => {
  let last = true;
  for (let t = 0; t < seconds; t += 1 / 60) last = jelly.step(1 / 60);
  return last;
};

describe("stapler-jelly", () => {
  it("sways after a bump and comes to rest by itself, at home", () => {
    const jelly = new Jiggle(1.1);
    jelly.hit(0.85, 0.35, 0.25);
    let most = 0;
    for (let t = 0; t < 1; t += 1 / 60) {
      jelly.step(1 / 60);
      most = Math.max(most, Math.abs(jelly.swayX.x));
    }
    expect(most).toBeGreaterThan(0.12);
    expect(run(jelly, 12)).toBe(false);
    expect(jelly.pos).toEqual([0, 0, 0]);
  });

  it("lands where it was thrown and never slides off the desk", () => {
    const jelly = new Jiggle(1.1);
    let landed = false;
    jelly.jump({ to: [0.5, -1, 2], over: 0.5, seconds: 0.5, then: () => (landed = true) });
    run(jelly, 0.6);
    expect(landed).toBe(true);
    expect(jelly.pos[1]).toBeCloseTo(-1);
    const other = new Jiggle(1.1);
    for (let i = 0; i < 40; i++) other.hit(1, 0.5);
    run(other, 1);
    expect(Math.abs(other.pos[0])).toBeLessThanOrEqual(1.1);
  });
});

describe("the table's camera", () => {
  it("finds the point of the table under a place on the page", () => {
    const camera = new TableCamera([300, 196, 91], 0.31);
    const at = camera.project([0.7, 0, -0.9]);
    const [x, y, z] = camera.onHeight(at.x, at.y);
    expect(x).toBeCloseTo(0.7);
    expect(y).toBe(0);
    expect(z).toBeCloseTo(-0.9);
  });
});
