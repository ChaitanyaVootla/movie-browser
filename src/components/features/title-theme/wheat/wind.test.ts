import { describe, expect, it } from "vitest";
import { ridge } from "./outline";
import { blow, burst, COLS, composeStill, createSheet, isCalm, kick, pushAt, ROWS, stepSheet, windAt, type Hand, type Sheet } from "./wind";

const field = () => createSheet(-600, 1280, 720, 40);
const run = (s: Sheet, seconds: number, hand: Hand | null = null) => {
  for (let t = 0; t < seconds; t += 1 / 60) stepSheet(s, 1 / 60, hand, 1);
};
const cell = (s: Sheet, x: number, row: number) => row * COLS + Math.round(((x - s.x0) / (s.x1 - s.x0)) * (COLS - 1));

describe("wheat wind", () => {
  it("hits quickly and goes slowly", () => {
    expect(pushAt(-0.5)).toBeLessThan(0.01);
    expect(pushAt(0)).toBe(1);
    expect(pushAt(1)).toBeGreaterThan(0.15);
    expect(pushAt(4)).toBeLessThan(0.05);
  });

  it("carries one gust out of the photograph into our field", () => {
    const s = field();
    blow(s, -1, 0.6, 1);
    let photo = 0;
    let ours = 0;
    for (let t = 0; t < 5; t += 1 / 60) {
      stepSheet(s, 1 / 60, null, 1);
      if (!photo && windAt(s, 600, 600) < -0.2) photo = t;
      if (!ours && windAt(s, -300, 640) < -0.2) ours = t;
    }
    expect(photo).toBeGreaterThan(0);
    expect(ours).toBeGreaterThan(photo + 0.5);
  });

  it("bends the wheat away from a click on both sides", () => {
    const s = field();
    burst(s, 200, 600, 1, 1);
    run(s, 0.45);
    expect(windAt(s, 320, 600)).toBeGreaterThan(0.1);
    expect(windAt(s, 80, 600)).toBeLessThan(-0.1);
  });

  it("parts for a hand and rises again slowly", () => {
    const s = field();
    const hand: Hand = { x: 300, y: 600, vx: 0, reach: 60, deep: false };
    run(s, 0.6, hand);
    const row = Math.round(((600 - ridge(300)) / (720 - ridge(300))) * (ROWS - 1));
    const [l, r] = [cell(s, 262, row), cell(s, 338, row)];
    expect(s.part[l]).toBeLessThan(-0.3);
    expect(s.part[r]).toBeGreaterThan(0.3);
    const open = s.part[r];
    run(s, 0.35);
    expect(s.part[r]).toBeGreaterThan(open * 0.35);
    run(s, 4);
    expect(Math.abs(s.part[r])).toBeLessThan(0.03);
  });

  it("comes to rest, so the page can sleep", () => {
    const s = field();
    expect(isCalm(s)).toBe(true);
    blow(s, 1, 0.6, 2);
    kick(s, 0, 600, 40, 5);
    run(s, 0.5);
    expect(isCalm(s)).toBe(false);
    run(s, 9);
    expect(s.gusts).toHaveLength(0);
    expect(isCalm(s)).toBe(true);
  });

  it("never bends past its limit and holds a still for reduced motion", () => {
    const s = field();
    for (let i = 0; i < 5; i++) burst(s, 100, 600, 1.6, i);
    run(s, 1);
    expect(Math.max(...s.bend.map(Math.abs))).toBeLessThanOrEqual(1.06);
    const held = field();
    composeStill(held);
    expect(held.gusts).toHaveLength(0);
    expect(Math.max(...held.bend.map(Math.abs))).toBeGreaterThan(0.1);
  });
});
