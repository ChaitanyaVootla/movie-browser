import { describe, expect, it } from "vitest";
import { gripFor, hemAt, MOST, NUMBERS, PANELS, type Pose, ribAt, Spring, toHero, Water } from "./umbrella";

const pose: Pose = { grip: [300, 400, 0], roll: 0, pitch: 0, spin: 0, open: 1 };

describe("yellow umbrella", () => {
  it("opens wide, folds narrow, turns inside out", () => {
    const [open, folded, turned] = [ribAt(1, 1), ribAt(1, 0), ribAt(1, 2)];
    expect(open[0]).toBeGreaterThan(0.85);
    expect(open[1]).toBeGreaterThan(0.3);
    expect(folded[0]).toBeLessThan(0.15);
    expect(folded[1]).toBeGreaterThan(0.95);
    expect(turned[1]).toBeLessThan(-0.3);
    // The bend goes through zero on the way.
    for (let o = 0; o <= 2; o += 0.01) expect(Number.isFinite(ribAt(1, o)[0] + ribAt(1, o)[1])).toBe(true);
  });

  it("stands over its grip and leans to the right", () => {
    expect(toHero([0, 0, 0], pose, 100)[0]).toBeCloseTo(300);
    expect(toHero([0, 0, 0], pose, 100)[1]).toBeCloseTo(298);
    expect(toHero([0, 0, 0], { ...pose, roll: 0.3 }, 100)[0]).toBeGreaterThan(320);
  });

  it("finds the grip for a middle, whichever way it leans", () => {
    for (const [roll, pitch] of [[0, 0], [2.4, 0.2], [-5, -0.4]]) {
      const grip = gripFor([120, 90, -300], roll, pitch, 330);
      toHero([0, -0.25, 0], { ...pose, grip, roll, pitch }, 330).forEach((v, i) => expect(v).toBeCloseTo([120, 90, -300][i]));
    }
  });

  it("has a hem that closes round", () => {
    hemAt(0, pose, 100).forEach((v, i) => expect(v).toBeCloseTo(hemAt(PANELS, pose, 100)[i]));
  });

  it("comes home exactly", () => {
    const s = new Spring(1, 25, 0.38);
    for (let i = 0; i < 300; i++) s.step(0, 1 / 60);
    expect(s.at).toBe(0);
  });

  it("splashes where a drop meets the ground and loses every drop in the end", () => {
    const water = new Water(() => 0.5, 200);
    water.add([50, 190, 0], 1.4, 0, 300, 2);
    for (let i = 0; i < 4; i++) water.step(1 / 60);
    expect(water.count).toBe(3);
    expect(water.drops[5]).toBeLessThan(0);
    for (let i = 0; i < MOST + 50; i++) water.add([0, 0, 0], 1, 0, 0, 1);
    expect(water.count).toBe(MOST);
    for (let i = 0; i < 200; i++) water.step(1 / 60);
    expect(water.count).toBe(0);
    expect(water.drops).toHaveLength(MOST * NUMBERS);
  });
});
