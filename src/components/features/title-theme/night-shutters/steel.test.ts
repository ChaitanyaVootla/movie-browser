import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { deepAt, Weight, windowOf } from "./steel";

const scene = (over: Partial<SurfaceScene>) => over as SurfaceScene;
const him = (...xs: number[]) => xs.map((x) => ({ x, y: 200 }));
const desk = scene({ width: 1440, height: 540, phone: false, ink: { left: 48, top: 163, width: 499, height: 159 }, people: him(875, 1090) });
const tablet = scene({ width: 820, height: 660, phone: false, ink: { left: 34, top: 300, width: 497, height: 158 }, people: him(577, 835) });

describe("windowOf", () => {
  it.each([["desk", desk], ["tablet", tablet]])("keeps the title in the steel and the wall off him (%s)", (_name, s) => {
    const w = windowOf(s);
    expect(w.left).toBeLessThan(s.ink.left);
    expect(w.right).toBeGreaterThan(s.ink.left + s.ink.width);
    expect(w.end).toBeGreaterThan(w.right);
    expect(w.end).toBeLessThan(Math.min(...s.people.map((p) => p.x)));
    expect(w.above).toBeLessThan(s.ink.top);
    expect(w.below).toBeGreaterThan(w.foot);
  });

  it("hangs the chain only where there is wall for it", () => {
    expect(windowOf(desk).chain).not.toBeNull();
    expect(windowOf(tablet).chain).toBeNull();
  });
});

describe("Weight", () => {
  it("follows the hand, never past its rail, then falls, hits and lies still", () => {
    const shutter = new Weight(64, 1900);
    shutter.hold = 500;
    for (let i = 0; i < 60; i++) shutter.step(1 / 60);
    expect(shutter.y).toBeGreaterThan(60);
    expect(shutter.y).toBeLessThanOrEqual(64 * 1.08);
    shutter.hold = null;
    let hardest = 0;
    let t = 0;
    for (; !shutter.still && t < 5; t += 1 / 60) hardest = Math.max(hardest, shutter.step(1 / 60));
    expect(hardest).toBeGreaterThan(300);
    expect(t).toBeLessThan(1.5);
    expect(shutter.y).toBe(0);
  });
});

it("eases a dent out completely", () => {
  const d = { x: 0, y: 0, r: 30, deep: 20, born: 10, until: 17 };
  expect(deepAt(d, 9)).toBe(0);
  expect(deepAt(d, 12)).toBeCloseTo(20, 1);
  expect(deepAt(d, 19.7)).toBe(0);
});
