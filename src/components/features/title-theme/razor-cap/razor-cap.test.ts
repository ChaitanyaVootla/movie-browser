import { describe, expect, it } from "vitest";
import { HANG, HOOK, LAID, lastCorner, placeCap, project } from "./layout";
import { FLIGHT, GLINT, createCap, flick, flightAt, glintAt, stepCap } from "./motion";
import { knock, stepSoot, type Mote } from "./soot";

const ink = { left: 50, top: 200, width: 500, height: 90 };
const ledge = { ink, tops: null, settled: true, width: 1440, height: 540, phone: false };

describe("razor cap layout", () => {
  it("finds the last letter's outer top corner", () => {
    const tops = new Float32Array(500).fill(Infinity);
    for (let i = 460; i < 490; i++) tops[i] = i > 484 ? 30 : 4;
    expect(lastCorner(tops, ink)).toEqual({ x: 50 + 484, y: 204 });
    expect(lastCorner(null, ink).x).toBeCloseTo(542.5);
  });
  it("lies on the letters where the horse stands beside the title, hangs from the last one on a wide screen, and is thrown over the dark", () => {
    const s = placeCap(ledge, 1);
    expect(s.hang).toBe(LAID);
    expect(s.body.height / 540).toBeGreaterThan(0.2);
    expect(s.body.left + s.body.width).toBeLessThanOrEqual(ink.left + ink.width);
    expect(s.across).toBeLessThan(0);
    const wide = placeCap({ ...ledge, width: 1920, height: 648 }, 1);
    expect(wide.hang).toBe(HANG);
    expect(wide.body.left).toBeGreaterThan(ink.left + ink.width * 0.9);
    expect(wide.body.left + wide.body.width + wide.across).toBeLessThan(1920 - 1.565 * 648 + 1);
    const p = placeCap({ ...ledge, ink: { left: 66, top: 188, width: 258, height: 47 }, width: 390, height: 436, phone: true }, 1);
    expect(p.across).toBeLessThan(0);
    expect(p.body.left + p.body.width).toBeLessThanOrEqual(390);
  });
  it("the hook is behind the cap's near side", () => {
    const at = project(HOOK, HANG.yaw, HANG.pitch, HANG.roll);
    expect(at.x).toBeLessThan(0);
    expect(Math.abs(at.y)).toBeLessThan(0.6);
  });
});

describe("razor cap motion", () => {
  it("a thrown cap comes back to where it hung", () => {
    const end = flightAt(FLIGHT);
    expect(end.across).toBeCloseTo(0);
    expect(end.up).toBeCloseTo(0);
    expect(end.spin).toBeCloseTo(4);
    expect(end.level).toBe(0);
    expect(flightAt(0)).toMatchObject({ across: 0, spin: 0, level: 0 });
  });
  it("settles, and a second click in the air changes nothing", () => {
    const c = createCap();
    flick(c);
    stepCap(c, 0.5);
    flick(c);
    expect(c.t).toBe(0.5);
    let n = 0;
    while (stepCap(c, 1 / 60) && n < 3000) n++;
    expect(c.t).toBe(-1);
    expect(n / 60).toBeLessThan(9);
  });
  it("a glint runs from one end of the edge to the other", () => {
    expect(glintAt(-1)).toBeLessThan(-3);
    expect(glintAt(0)).toBeCloseTo(-1.5);
    expect(glintAt(GLINT)).toBeCloseTo(1.5);
  });
  it("soot dies away", () => {
    const m: Mote[] = [];
    knock(m, () => 0.5, 0, 0, 100, 500, 10, 10);
    expect(m.length).toBeLessThanOrEqual(90);
    for (let i = 0; i < 200; i++) stepSoot(m, 1 / 60);
    expect(m).toHaveLength(0);
  });
});

describe("a small window", () => {
  it("lays the cap on the letters and throws it away from his face", () => {
    const s = placeCap({ ink: { left: 48, top: 150, width: 500, height: 90 }, tops: null, settled: true, width: 1024, height: 480, phone: false }, 1);
    expect(s.hang).toBe(LAID);
    expect(s.body.left + s.body.width).toBeLessThanOrEqual(1024 - 1.08 * 480);
    expect(s.across).toBeLessThan(0);
  });
});
