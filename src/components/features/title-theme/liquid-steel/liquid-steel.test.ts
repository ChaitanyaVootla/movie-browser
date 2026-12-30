import { describe, expect, it, vi } from "vitest";
import { createRng } from "../kit/rng";
import { Field } from "../kit/surface/field";
import { Beads } from "./beads";
import { Strays } from "./edge";
import { Quicksilver } from "./quicksilver";

// Long simulations: seconds alone, more with every other test beside them.
vi.setConfig({ testTimeout: 30_000 });

const run = (step: (dt: number) => boolean, most: number): number => {
  let t = 0;
  while (t < most && step(1 / 60)) t += 1 / 60;
  return t;
};

describe("liquid steel", () => {
  it("takes the metal along, lets waves run and comes to rest level", () => {
    const field = new Field(900, 500, 0, 0);
    const metal = new Quicksilver(field, { left: 120, top: 150, right: 560, bottom: 480 }, 300);
    metal.hand(200, 200, 300, 200, 34, 1, 14);
    metal.step(1 / 120);
    const at = (Math.floor(200 / field.cell) * field.cols + Math.floor(250 / field.cell)) * 4;
    expect(field.data[at + 2]).toBeGreaterThan(0.3);
    expect(field.at(250, 200)).toBeLessThan(-3);
    metal.splash(400, 400, 40, -18);
    for (let i = 0; i < 24; i++) metal.step(1 / 60);
    expect(Math.abs(field.at(490, 400))).toBeGreaterThan(0.1);
    expect(run((dt) => metal.step(dt), 12)).toBeLessThan(8);
    expect(field.data.every((n) => n === 0)).toBe(true);
  });

  it("takes every drop back, also those that came down beside the pool", () => {
    let rings = 0;
    const beads = new Beads(createRng(3), 1, { top: 300, bottom: 540, edge: () => 600 }, () => rings++);
    for (let i = 0; i < 20; i++) beads.add(200 + i * 25, 200, 6, 500, -200, 0.1);
    expect(beads.list.length).toBeLessThanOrEqual(15);
    expect(run((dt) => beads.step(dt), 20)).toBeLessThan(12);
    expect(rings).toBeGreaterThan(14);
    expect(beads.values([[1, 2, 3]]).slice(0, 3)).toEqual([1, 2, 3]);
  });
});

describe("Strays", () => {
  it("creep home only while the metal is awake, are swallowed and thrown out again", () => {
    let swallowed = 0;
    const strays = new Strays(() => 0.5, 1, [[400, 30, 5]], () => 700, () => swallowed++);
    const [[x0]] = strays.values();
    expect(strays.step(1, 0)).toBe(false);
    expect(strays.values()[0][0]).toBe(x0);
    let most = 0;
    for (let t = 0; t < 12; t += 1 / 60) {
      strays.step(1 / 60, 1);
      if (swallowed) most = Math.max(most, strays.values()[0][0]);
    }
    expect(swallowed).toBeGreaterThan(1);
    expect(most).toBeCloseTo(730, 0);
  });
});
