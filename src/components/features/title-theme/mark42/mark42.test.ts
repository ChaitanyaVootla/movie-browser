import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { arrive, burst, createAssembly, LATE, ORDER, poseOf, stepAssembly, type Lock } from "./assembly";
import { MARK42_DEFAULTS, parseMark42Params } from "./params";
import { FOOT_Y, PARTS } from "./parts";
import { axisAngle, conj, length3, mul, turn } from "./quat";
import { snowHeight, snowPixels } from "./snow";

function run(a: ReturnType<typeof createAssembly>, seconds: number) {
  const seen: (Lock & { at: number })[] = [];
  let moving = true;
  let t = 0;
  let lean = 0;
  for (; t < seconds && moving; t += 1 / 60) {
    const locks: Lock[] = [];
    moving = stepAssembly(a, 1 / 60, 0, locks);
    seen.push(...locks.map((l) => ({ ...l, at: t })));
    lean = Math.max(lean, a.roll.x);
  }
  return { seen, moving, t, lean };
}

describe("mark42 assembly", () => {
  it("puts every plate back once, the late one last and late, and comes to rest upright", () => {
    const a = createAssembly();
    expect(burst(a, createRng(42))).toBe(true);
    expect(burst(a, createRng(42))).toBe(false);
    const { seen, moving, lean } = run(a, 12);
    expect(moving).toBe(false);
    expect(seen.map((l) => l.part).sort((x, y) => x - y)).toEqual(PARTS.map((_, i) => i));
    expect(seen.at(-1)).toMatchObject({ part: LATE, last: true });
    expect(seen.at(-1)!.at - seen.at(-2)!.at).toBeGreaterThan(0.4);
    expect(lean).toBeGreaterThan(0.12);
    expect(a.roll.x).toBe(0);
    PARTS.forEach((p, i) => expect(length3(poseOf(a, i).at.map((v, k) => v - p.at[k]) as [number, number, number])).toBeLessThan(0.01));
  });
  it("arrives from the depth and is home within four seconds", () => {
    const a = createAssembly();
    arrive(a, createRng(7));
    expect(poseOf(a, 5).scale).toBeLessThan(0.2);
    expect(run(a, 12).seen.at(-1)!.at).toBeLessThan(4);
  });
  it("never throws a plate through the snow", () => {
    const a = createAssembly();
    burst(a, createRng(3));
    for (let i = 0; i < 40; i++) {
      stepAssembly(a, 1 / 60, 0, []);
      PARTS.forEach((_, k) => expect(poseOf(a, k).at[1]).toBeGreaterThan(FOOT_Y));
    }
  });
  it("the core comes home first", () => {
    expect(PARTS[ORDER[0]].name === "arm" || PARTS[ORDER[0]].name === "wrist").toBe(true);
    expect(new Set(ORDER).size).toBe(PARTS.length);
  });
});

describe("mark42 helpers", () => {
  it("turns and turns back", () => {
    const q = mul(axisAngle([0, 1, 0], 0.7), axisAngle([1, 0, 0], -0.3));
    const v = turn(conj(q), turn(q, [0.2, -0.5, 0.9]));
    expect(v[0]).toBeCloseTo(0.2);
    expect(v[2]).toBeCloseTo(0.9);
  });
  it("the snow is a heap with thin edges", () => {
    expect(snowHeight(0, 0)).toBeGreaterThan(0.3);
    expect(snowHeight(1, 0.9)).toBeLessThan(0.1);
    const px = snowPixels(80, 20);
    expect(px[3]).toBe(0);
    expect(px.some((v) => v > 0)).toBe(true);
  });
  it("params fall back to the defaults", () => {
    expect(parseMark42Params({ size: "x", tick: 9 })).toEqual({ ...MARK42_DEFAULTS, tick: 9 });
  });
});
