import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { caseStirs, createCaseBody, HASP_OPEN, knock, LID_MOST, lidRoom, poseCase, stepCase, type CaseBody } from "./case-body";
import { createCasePose } from "./case-pose";
import { CASE_SIZES, buildCase, PARTS } from "./case-shape";
import { createCues } from "./cues";
import { layScraps, letGo, SCRAP_FLOATS, SCRAPS, stepScraps, type Scrap } from "./debris";
import { FEATHER_FLOATS, FEATHERS, foldedWings, layFeathers } from "./wings";

const run = (b: CaseBody, seconds: number, each?: (b: CaseBody) => void) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    stepCase(b, 1 / 60);
    each?.(b);
  }
};

describe("the case as a thing with weight", () => {
  it("keeps its lid shut while a latch holds it, whatever pulls", () => {
    const b = createCaseBody();
    b.pull = 1.5;
    run(b, 1, (c) => expect(c.lid).toBe(0));
    b.open[0] = true;
    run(b, 1);
    expect(b.lid).toBeCloseTo(lidRoom(b), 2);
    b.open[1] = true;
    run(b, 1);
    expect(b.lid).toBeCloseTo(1.5, 1);
  });
  it("slams when let go, claps once hard and comes to rest", () => {
    const b = createCaseBody();
    b.open = [true, true];
    b.pull = 1.6;
    run(b, 1);
    b.pull = null;
    let most = 0;
    run(b, 6, (c) => (most = Math.max(most, c.clack)));
    expect(most).toBeGreaterThan(3);
    expect(b.lid).toBeLessThan(0.02);
    expect(caseStirs(b)).toBe(false);
  });
  it("hops at a knock, lands, falls asleep, and never sinks into the road", () => {
    const b = createCaseBody();
    knock(b, 1, 0.8);
    let high = 0;
    run(b, 8, (c) => {
      high = Math.max(high, c.up);
      expect(c.up).toBeGreaterThanOrEqual(0);
      expect(poseCase(c, 19.5, createCasePose()).hop[1]).toBeGreaterThanOrEqual(0);
    });
    expect(high).toBeGreaterThan(1.5);
    expect(caseStirs(b)).toBe(false);
  });
  it("rests on what looks out", () => {
    const b = createCaseBody();
    b.open = [true, true];
    b.push = 0.4;
    run(b, 3);
    expect(b.lid).toBeGreaterThan(0.3);
    expect(b.lid).toBeLessThan(0.55);
  });
  it("stays whole through a long frame", () => {
    const b = createCaseBody();
    b.open = [true, true];
    b.pull = 9;
    for (let i = 0; i < 80; i++) stepCase(b, 0.05);
    expect(b.lid).toBeLessThanOrEqual(LID_MOST);
    expect(b.hasps[0].x).toBeCloseTo(HASP_OPEN, 1);
  });
  it("is one mesh whose indices and parts fit", () => {
    const { data, index } = buildCase();
    const stride = CASE_SIZES.reduce((a, b) => a + b, 0);
    expect(data.length % stride).toBe(0);
    expect(Math.max(...index)).toBeLessThan(data.length / stride);
    for (let i = 0; i < data.length; i += stride) expect(data[i + 7]).toBeLessThan(PARTS);
    expect(data.every(Number.isFinite)).toBe(true);
  });
});

describe("the script", () => {
  it("runs in order; a new script voids the rest of the old one", () => {
    const said: string[] = [];
    const c = createCues();
    c.start([[0.2, () => said.push("b")], [0.1, () => said.push("a")], [0.3, () => c.start([[0.1, () => said.push("new")]])], [0.3, () => said.push("void")]]);
    c.step(0.35);
    expect(said).toEqual(["a", "b"]);
    c.step(0.11);
    expect(said).toEqual(["a", "b", "new"]);
    expect(c.done).toBe(true);
  });
});

describe("what blows out", () => {
  it("never holds more than there is room for, and all of it goes", () => {
    const list: Scrap[] = [];
    const air = { x: 700, y: 380, gust: 600, floor: 500, reach: 500 };
    const rng = createRng(4);
    for (let i = 0; i < 30; i++) letGo(list, 5, air, 1, rng, [0, 1, 2]);
    expect(list.length).toBeLessThanOrEqual(SCRAPS);
    const rows = new Float32Array(SCRAPS * SCRAP_FLOATS);
    for (let t = 0; t < 40 && list.length; t += 1 / 30) {
      stepScraps(list, air, 1, 1 / 30);
      layScraps(list, rows);
      expect(rows.every(Number.isFinite)).toBe(true);
    }
    expect(list).toHaveLength(0);
  });
  it("lays no feather while the wings are folded and all of them when they are out", () => {
    const rows = new Float32Array(FEATHERS * FEATHER_FLOATS);
    const at = { root: [700, -420, 0] as [number, number, number], unit: 19, left: 700, right: 740, up: 380 };
    expect(layFeathers(foldedWings(), at, rows)).toBe(0);
    const n = layFeathers({ rise: 1, open: 1, fan: 1, beat: 0, rush: 0 }, at, rows);
    expect(n).toBeGreaterThan(20);
    expect(n).toBeLessThanOrEqual(FEATHERS);
    expect(rows.every(Number.isFinite)).toBe(true);
  });
});
