import { describe, expect, it } from "vitest";
import { createToy, DRAW, FADE, LOOK, see, seeing, sightOf, stepToy, turnOver } from "./motion";
import { parseToyScalpelParams, TOY_SCALPEL_DEFAULTS } from "./params";

const still = { roll: 0, yaw: 0 };
const run = (toy: ReturnType<typeof createToy>, seconds: number): boolean => {
  let moving = true;
  for (let i = 0; i < seconds * 60 && moving; i++) moving = stepToy(toy, 1 / 60, still, 3);
  return moving;
};

describe("toy-scalpel motion", () => {
  it("turns over by half turns and comes to rest", () => {
    const toy = createToy();
    turnOver(toy);
    expect(run(toy, 8)).toBe(false);
    expect(toy.turn.x).toBeCloseTo(Math.PI, 1);
  });
  it("a click draws one organ, lets it hang, fades it and moves on to the next", () => {
    const toy = createToy();
    see(toy);
    run(toy, DRAW + 0.5);
    expect(seeing(toy)).toBe(true);
    expect(sightOf(toy, "heart").drawn).toBe(1);
    expect(sightOf(toy, "heart").light).toBeCloseTo(1);
    expect(run(toy, LOOK + FADE + 3)).toBe(false);
    expect(toy.organ).toBe(1);
    expect(sightOf(toy, "lungs").light).toBe(0);
  });
  it("a click on a finished drawing hurries it off and starts the next", () => {
    const toy = createToy();
    see(toy);
    run(toy, DRAW + 0.2);
    see(toy);
    run(toy, FADE * 0.45 + 0.2);
    expect(toy.organ).toBe(1);
    expect(seeing(toy)).toBe(true);
    expect(toy.t).toBeLessThan(0.5);
  });
  it("params fall back to their defaults", () => {
    expect(parseToyScalpelParams({ size: "big" })).toEqual(TOY_SCALPEL_DEFAULTS);
  });
});
