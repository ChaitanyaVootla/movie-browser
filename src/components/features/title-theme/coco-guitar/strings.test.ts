import { describe, expect, it } from "vitest";
import { createRng, rotation } from "../kit";
import { COCO_GUITAR_DEFAULTS, parseCocoGuitarParams } from "./params";
import { lift, scatter, stepPetals } from "./petals";
import { crossed, layStrings, project, stepStrings, strum } from "./strings";

const lay = () => layStrings(rotation(0), 5, 100, { x: 100, y: 130 });

describe("guitar", () => {
  it("projects like the camera: up is up, nearer is bigger, a positive yaw shows more of the right", () => {
    expect(project([0, 0.5, 0], rotation(0), 5, 100, { x: 0, y: 0 }).y).toBeCloseTo(-50);
    expect(project([0.5, 0, 1], rotation(0), 5, 100, { x: 0, y: 0 }).x).toBeCloseTo(62.5);
    expect(project([0, 0, 1], rotation(0.3), 5, 100, { x: 0, y: 0 }).x).toBeGreaterThan(0);
  });
  it("plucks the strings a pointer crosses, and only those", () => {
    const six = lay();
    expect(crossed(six, { x: 60, y: 130 }, { x: 140, y: 130 }, 0.8)).toBe(6);
    const again = lay();
    expect(crossed(again, { x: 60, y: 130 }, { x: 100, y: 130 }, 0.8)).toBe(3);
    expect(again[5].amp).toBe(0);
    expect(crossed(lay(), { x: 60, y: 400 }, { x: 140, y: 400 }, 0.8)).toBe(0);
  });
  it("a strum rings low to high and dies away", () => {
    const six = lay();
    strum(six);
    stepStrings(six, 0.05);
    expect(six[0].amp).toBeGreaterThan(0);
    expect(six[5].amp).toBe(0);
    let moving = true;
    for (let i = 0; i < 60 * 8 && moving; i++) moving = stepStrings(six, 1 / 60);
    expect(moving).toBe(false);
  });
  it("petals rise, then all come down where they may lie", () => {
    const rng = createRng(4);
    const petals = scatter(rng, 30, 200, 300, 60, 10);
    lift(petals, rng, 200, 90);
    let top = Infinity;
    let flying = true;
    for (let i = 0; i < 60 * 14 && flying; i++) {
      flying = stepPetals(petals, 1 / 60, 90, { left: 60, right: 340 });
      top = Math.min(top, ...petals.map((p) => p.y));
    }
    expect(top).toBeLessThan(260);
    expect(flying).toBe(false);
    expect(petals.every((p) => p.y === p.floor)).toBe(true);
  });
  it("params fall back to the defaults", () => {
    expect(parseCocoGuitarParams({ petals: "x" })).toEqual(COCO_GUITAR_DEFAULTS);
  });
});
