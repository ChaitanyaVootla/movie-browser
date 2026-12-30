import { describe, expect, it } from "vitest";
import type { PictureView } from "../kit";
import { airAt, airBusy, bandOf, createAir, CROSSING, feedAir, SPOTS } from "./sand";
import { speckTile } from "./sand-stage";

const desk: PictureView = { x: 480, y: 0, scale: 0.75, crop: [0, 0, 1, 1] };
const phone: PictureView = { x: 0, y: 0, scale: 390 / 1280, crop: [0, 0, 1, 1] };

describe("the wind over the sand", () => {
  it("reaches the right edge first and the left edge last", () => {
    const air = createAir();
    for (let t = 0; t < CROSSING / 2; t += 1 / 60) feedAir(air, 1, 1 / 60);
    expect(airAt(air, 0)).toBeGreaterThan(0.95);
    expect(airAt(air, SPOTS - 1)).toBe(0);
    for (let t = 0; t < CROSSING; t += 1 / 60) feedAir(air, 1, 1 / 60);
    expect(airAt(air, SPOTS - 1)).toBeCloseTo(1);
  });

  it("lies still only when the last of a gust has left", () => {
    const air = createAir();
    expect(airBusy(air)).toBe(false);
    feedAir(air, 1, 0.1);
    feedAir(air, 0, 0.5);
    expect(airBusy(air)).toBe(true);
    feedAir(air, 0, CROSSING + 0.2);
    expect(airBusy(air)).toBe(false);
  });
});

describe("where the sand is", () => {
  it("stays low over the ground and begins right of the words", () => {
    const b = bandOf(desk, { width: 1440, height: 540 }, 623);
    if (!b) throw new Error("no band");
    expect(b.top + b.ground).toBeCloseTo(414.75);
    expect(b.top).toBeGreaterThan(260);
    expect(b.top + b.height).toBe(540);
    expect(b.left + b.fade[0]).toBeGreaterThan(623);
    expect(b.fade[1]).toBeGreaterThan(b.fade[0] + 100);
  });

  it("is smaller on a phone, and nowhere without ground", () => {
    const b = bandOf(phone, { width: 390, height: 429 }, 0);
    expect(b?.size).toBe(0.5);
    expect(b?.width).toBe(390);
    expect(bandOf({ ...desk, crop: [0, 0, 1, 0.6] }, { width: 1440, height: 324 }, 0)).toBeNull();
  });
});

it("has specks that are mostly faint, a few full", () => {
  const t = speckTile(64, 41);
  const mean = t.reduce((a, b) => a + b, 0) / t.length;
  expect(mean).toBeGreaterThan(80);
  expect(mean).toBeLessThan(105);
  expect(Math.max(...t)).toBeGreaterThan(245);
});
