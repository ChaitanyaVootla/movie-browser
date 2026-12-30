import { describe, expect, it } from "vitest";
import { Goo, MOST_BALLS } from "./goo";

const body = () => new Goo([{ x: 0, y: 0, r: 40, proud: 1 }, { x: 60, y: 0, r: 40, proud: 1 }], 1);

describe("goo", () => {
  it("keeps to the uniform's size however much is poured", () => {
    const goo = body();
    for (let i = 0; i < 90; i++) goo.pour(100 + i * 40, 50, 20, 1);
    expect(goo.balls.length + goo.drips.length).toBe(MOST_BALLS);
    expect(goo.numbers(0)).toHaveLength(MOST_BALLS * 4);
  });

  it("scribbling on one spot stays one drop of bounded size", () => {
    const goo = body();
    for (let i = 0; i < 200; i++) goo.pour(300 + (i % 5), 80, 20, 1);
    expect(goo.drips).toHaveLength(1);
    expect(goo.drips[0].full).toBeLessThanOrEqual(29);
  });

  it("creeps home and comes to rest", () => {
    const goo = body();
    for (let x = 120; x < 500; x += 25) goo.pour(x, 30, 20, 0.5);
    let steps = 0;
    while (goo.step(1 / 60) && steps < 1000) steps++;
    expect(steps).toBeGreaterThan(60);
    expect(steps).toBeLessThan(400);
    expect(goo.drips).toHaveLength(0);
  });

  it("knows inside from outside", () => {
    const goo = body();
    expect(goo.at(30, 0, 1 / 17)).toBeLessThan(0);
    expect(goo.at(300, 0, 1 / 17)).toBeGreaterThan(100);
  });
});
