import { describe, expect, it } from "vitest";
import { rotation } from "../kit";
import { BOX, SPOTS, spotAt } from "./box.glsl";
import { AJAR, createBox, LIFT, open, project, settle, stepBox } from "./motion";
import { BOX_DEFAULTS, parseBoxParams } from "./params";

const run = (s: ReturnType<typeof createBox>, max = 12) => {
  let top = 0;
  let t = 0;
  while (t < max) {
    t += 1 / 60;
    const moving = stepBox(s, 1 / 60);
    top = Math.max(top, s.lift.x);
    if (!moving) break;
  }
  return { top, t };
};

describe("the box", () => {
  it("is cut, lifts one flap, drops it and stays a crack open", () => {
    const s = createBox();
    expect(open(s)).toBe(true);
    expect(open(s)).toBe(false);
    const { top, t } = run(s);
    expect(top).toBeCloseTo(LIFT, 2);
    expect(t).toBeLessThan(5.5);
    expect(s).toMatchObject({ phase: "shut", cut: 1 });
    expect(s.lift.x).toBeCloseTo(AJAR, 3);
  });
  it("needs no second cut", () => {
    const s = createBox();
    open(s);
    run(s);
    open(s);
    expect(s.phase).toBe("hold");
  });
  it("something inside settles by a hair and comes to rest", () => {
    const s = createBox();
    settle(s, 1);
    let far = 0;
    for (let i = 0; i < 300 && stepBox(s, 1 / 60); i++) far = Math.max(far, Math.abs(s.slide.x));
    expect(far).toBeGreaterThan(0.004);
    expect(far).toBeLessThan(0.03);
    expect(stepBox(s, 1 / 60)).toBe(false);
  });
  it("raindrops land on the lid", () => {
    for (let i = 0; i < SPOTS * 3; i++) {
      const { x, z } = spotAt(i);
      expect(Math.abs(x)).toBeLessThan(BOX.w);
      expect(Math.abs(z)).toBeLessThan(BOX.d);
    }
  });
  it("projects the middle to the middle and up to up", () => {
    expect(project([0, 0, 0], rotation(0.5, 0.4, 0), 8, 0.7)).toEqual({ x: 0.5, y: 0.5 });
    expect(project([0, 1, 0], rotation(0.5, 0.4, 0), 8, 0.7).y).toBeLessThan(0.5);
  });
  it("params fall back to the defaults", () => {
    expect(parseBoxParams({ size: "x" })).toEqual(BOX_DEFAULTS);
  });
});
