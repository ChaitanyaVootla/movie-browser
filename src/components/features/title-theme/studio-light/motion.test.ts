import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { createFall, letGo, stepFall, winchAt, WINCH, WRECK } from "./fall";
import { aimAt, createLantern, filament, inBeam, onScreen, PARKED, REST, stepLantern, switchOn } from "./motion";
import { parseStudioLightParams, STUDIO_LIGHT_DEFAULTS } from "./params";
import { createRain, DRY, groundAt, sheltersOf, stepRain } from "./rain";

const run = (l: ReturnType<typeof createLantern>, seconds: number) => {
  let moving = true;
  for (let i = 0; i < seconds * 60 && moving; i++) moving = stepLantern(l, 1 / 60, null, 6, 300);
  return moving;
};

describe("stage lantern", () => {
  it("lights on a click, then goes dark, closes and sleeps", () => {
    const l = createLantern();
    expect(switchOn(l)).toBe(true);
    for (let i = 0; i < 120; i++) stepLantern(l, 1 / 60, null, 6, 300);
    expect(l.power).toBeGreaterThan(0.95);
    expect(l.door.x).toBeGreaterThan(0.9);
    expect(run(l, 30)).toBe(false);
    expect(l.power).toBe(0);
    expect(l.door.x).toBeCloseTo(PARKED, 1);
    expect(l.yaw.x).toBeCloseTo(REST.yaw, 1);
  });
  it("the filament starts and ends dark", () => {
    expect(filament(0, 6)).toBe(0);
    expect(filament(3, 6)).toBe(1);
    expect(filament(7.6, 6)).toBe(0);
  });
  it("looks at the pointer on both sides, never behind itself", () => {
    expect(aimAt(-300, 100, 200).yaw).toBeLessThan(-0.8);
    expect(aimAt(300, 100, 200).yaw).toBeGreaterThan(0.8);
    expect(aimAt(9000, 0, 200).yaw).toBeLessThanOrEqual(1.2);
    const down = onScreen(REST.yaw, REST.tilt);
    expect(down.x).toBeLessThan(0);
    expect(down.y).toBeGreaterThan(0);
  });
  it("dust shows only inside the beam", () => {
    const lens = { x: 0, y: 0 };
    expect(inBeam({ x: -100, y: 0 }, lens, Math.PI, 400)).toBeGreaterThan(0.4);
    expect(inBeam({ x: 100, y: 0 }, lens, Math.PI, 400)).toBe(0);
    expect(inBeam({ x: -100, y: 120 }, lens, Math.PI, 400)).toBe(0);
  });
  it("params fall back to the defaults", () => {
    expect(parseStudioLightParams({ size: "x" })).toEqual(STUDIO_LIGHT_DEFAULTS);
  });
  it("falls once, smashes once, and a new one hangs in its place", () => {
    const f = createFall();
    expect(letGo(f)).toBe(true);
    expect(letGo(f)).toBe(false);
    const events: string[] = [];
    let deepest = 0;
    for (let i = 0; i < (WRECK + WINCH + 2) * 60; i++) {
      const e = stepFall(f, 1 / 60, 220);
      if (e) events.push(e);
      deepest = Math.max(deepest, f.y);
    }
    expect(events.slice(0, 2)).toEqual(["snap", "smash"]);
    expect(events.filter((e) => e === "smash")).toHaveLength(1);
    expect(deepest).toBe(220);
    expect(f).toEqual(createFall());
  });
  it("the winch only ever pays out", () => {
    let last = 0;
    for (let s = 0; s <= 1; s += 0.01) {
      expect(winchAt(s)).toBeGreaterThanOrEqual(last);
      last = winchAt(s);
    }
    expect(winchAt(1)).toBe(1);
  });
  it("rains only on the pointer, stops at the letters, and dries up", () => {
    const ledge = { ink: { left: 50, top: 100, width: 24, height: 60 }, tops: new Float32Array(24).fill(8), settled: true, width: 800, height: 500, phone: false };
    const shelters = sheltersOf(ledge, [{ left: 40, top: 300, width: 200, height: 20 }]);
    expect(groundAt(shelters, 60, 500)).toBe(108);
    expect(groundAt(shelters, 200, 500)).toBe(298);
    expect(groundAt(shelters, 600, 500)).toBe(500);
    const rain = createRain(40);
    rain.dry = 0;
    const rng = createRng(4);
    for (let i = 0; i < 60; i++) stepRain(rain, 1 / 60, { x: 60, y: 400 }, 20, 500, shelters, rng);
    const falling = rain.drops.filter((d) => d.on);
    expect(falling.length).toBeGreaterThan(5);
    expect(falling.every((d) => Math.abs(d.x - 60) <= 20 && d.y <= d.end)).toBe(true);
    let wet = true;
    for (let i = 0; i < (DRY + 2) * 60 && wet; i++) wet = stepRain(rain, 1 / 60, { x: 60, y: 400 }, 20, 500, shelters, rng);
    expect(wet).toBe(false);
  });
});
