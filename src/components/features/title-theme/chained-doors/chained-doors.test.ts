import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { HANDLE, HINGE, REACH } from "./doors.glsl";
import { hatch, shake, stepDust, stepFlies, takeOff, type Dust } from "./flies";
import { LIMIT, chainPose, onLeaf } from "./geometry";
import { placeDoors } from "./layout";
import { LURK, REST, SHOVE, createDoors, handAt, lurkAt, notice, shove, stepDoors } from "./motion";
import { WORDS, strokesOf, warningGlsl } from "./warning";

const ledge = { ink: { left: 50, top: 190, width: 498, height: 112 }, tops: null, settled: true, width: 1440, height: 540, phone: false };

describe("the warning", () => {
  it("says what it says, each word on its own door", () => {
    expect(WORDS.map((w) => w.text).join(" ")).toBe("DONT OPEN DEAD INSIDE");
    WORDS.forEach((w, i) => {
      const xs = strokesOf(w, 1402 + i).flatMap(([a, , c]) => [a, c]);
      const right = i % 2 === 1;
      expect(Math.min(...xs)).toBeGreaterThan(right ? 0.03 : -0.77);
      expect(Math.max(...xs)).toBeLessThan(right ? 0.77 : -0.03);
    });
  });
  it("is one table and loops that start from ZERO", () => {
    const src = warningGlsl();
    expect(src.match(/for\(int i=ZERO/g)).toHaveLength(2);
    expect(src).not.toMatch(/NaN|undefined/);
  });
});

describe("the chain", () => {
  it("hangs through both handles and is straight at the limit", () => {
    expect(onLeaf(-1, 0, HANDLE, REACH)[0]).toBeCloseTo(HANDLE - HINGE);
    expect(chainPose(LIMIT, LIMIT).taut).toBeCloseTo(1, 3);
    expect(chainPose(LIMIT, LIMIT).sag[0]).toBeLessThan(0.02);
    expect(chainPose(...REST).sag[0]).toBeGreaterThan(0.08);
  });
  it("never lets the doors past it, and all comes to rest after a shove", () => {
    const s = createDoors();
    shove(s);
    let [n, snapped] = [0, 0];
    while (stepDoors(s, 1 / 60) && n++ < 3000) {
      expect(s.left.x + s.right.x).toBeLessThanOrEqual(LIMIT * 2 + 1e-6);
      expect(Math.min(s.left.x, s.right.x)).toBeGreaterThanOrEqual(0.02);
      snapped = Math.max(snapped, s.snap);
    }
    expect(snapped).toBeGreaterThan(0.5);
    expect(n / 60).toBeLessThan(SHOVE + 6);
    expect(s.left.x).toBeCloseTo(REST[0], 2);
  });
  it("opens a little for a pointer, once", () => {
    const s = createDoors();
    expect(notice(s, true)).toBe(true);
    expect(notice(s, true)).toBe(false);
    for (let i = 0; i < 60; i++) stepDoors(s, 1 / 60);
    expect(s.left.x).toBeGreaterThan(REST[0] + 0.05);
    for (let i = 0; i < 600; i++) stepDoors(s, 1 / 60);
    expect(s.lurk).toBe(-1);
  });
});

describe("what is inside", () => {
  it("puts its fingers through and takes them back", () => {
    for (const hand of [0, 1] as const) {
      expect(Math.max(...handAt(-1, hand), ...handAt(0.3, hand))).toBe(0);
      expect(Math.min(...handAt(2.2, hand))).toBeGreaterThan(0.7);
      expect(Math.max(...handAt(SHOVE, hand))).toBeLessThan(0.02);
    }
  });
  it("goes past the gap and is gone", () => {
    expect(lurkAt(-1)[1]).toBe(0);
    expect(lurkAt(LURK / 2)[1]).toBe(1);
    expect(lurkAt(LURK)[1]).toBe(0);
  });
});

describe("placing and the small things", () => {
  it("stands beside the title on its baseline; on its letters on a phone", () => {
    const s = placeDoors(ledge, 1);
    expect(s.body.height / 540).toBeGreaterThan(0.3);
    expect(s.body.left).toBeGreaterThan(548);
    expect(s.body.top + s.body.height).toBeCloseTo(302);
    const p = placeDoors({ ...ledge, ink: { left: 65, top: 187, width: 260, height: 59 }, width: 390, height: 446, phone: true }, 1);
    expect(p.body.height).toBeCloseTo(84);
    expect(p.body.top + p.body.height).toBeLessThan(200);
  });
  it("flies land, dust settles", () => {
    const rng = createRng(3);
    const perch = (r: () => number) => ({ x: 20 + 100 * r(), y: 20 + 100 * r() });
    const flies = hatch(4, rng, perch);
    expect(stepFlies(flies, 0.016, 200, 200)).toBe(false);
    for (const f of flies) takeOff(f, rng, perch, 100);
    let n = 0;
    while (stepFlies(flies, 1 / 60, 200, 200) && n < 1000) n++;
    expect(n / 60).toBeLessThan(3.1);
    for (const f of flies) expect(Math.hypot(f.x - f.toX, f.y - f.toY)).toBeLessThan(0.01);
    const dust: Dust[] = [];
    shake(dust, rng, 0, 0, 100, 500);
    expect(dust).toHaveLength(70);
    for (let i = 0; i < 120; i++) stepDust(dust, 1 / 60);
    expect(dust).toHaveLength(0);
  });
});

describe("a small window", () => {
  it("puts the doors on the letters instead of over Rick", () => {
    const s = placeDoors({ ink: { left: 48, top: 130, width: 500, height: 110 }, tops: null, settled: true, width: 1024, height: 480, phone: false }, 1);
    expect(s.perched).toBe(true);
    expect(s.body.left + s.body.width).toBeLessThan(1024 - 0.96 * 480 + 1);
    expect(s.body.height).toBeGreaterThan(480 * 0.2);
  });
});
