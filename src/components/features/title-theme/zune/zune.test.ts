import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { createCable, REACH, resample, shove, stepCable } from "./cable";
import { createFloat, drift, glowAt, HOME, inkOf, INKS, nudge, SONG_SECONDS, songAt, stepFloat } from "./motion";
import { parseZuneParams, ZUNE_DEFAULTS } from "./params";

const settle = (f: ReturnType<typeof createFloat>, seconds: number): boolean => {
  let moving = true;
  for (let i = 0; i < seconds * 60 && moving; i++) moving = stepFloat(f, 1 / 60);
  return moving;
};

describe("the player in zero gravity", () => {
  it("drifts to a new place and comes to rest", () => {
    const f = createFloat();
    expect(stepFloat(f, 1 / 60)).toBe(false);
    drift(f, createRng(3));
    expect(settle(f, 9)).toBe(false);
  });
  it("turns away from a hand and never far over the title", () => {
    const f = createFloat();
    for (let i = 0; i < 90; i++) {
      nudge(f, -0.3, 0, 1, 2);
      stepFloat(f, 1 / 60);
      expect(f.pose.x.x).toBeGreaterThanOrEqual(-0.071);
    }
    expect(settle(f, 14)).toBe(false);
    expect(Math.abs(f.pose.yaw.x - HOME.yaw)).toBeLessThan(0.05);
  });
  it("a change of song opens the display, lets the key up and ends", () => {
    expect(songAt(0).wipe).toBe(0);
    expect(songAt(0.1).press).toBeGreaterThan(0.9);
    expect(songAt(0.8).pulse).not.toBeNull();
    expect(songAt(SONG_SECONDS)).toEqual({ wipe: 1, press: 0, pulse: null });
    expect(glowAt(SONG_SECONDS)).toBeLessThan(0.03);
    expect(inkOf(INKS.length)).toEqual(INKS[0]);
  });
});

describe("the cable", () => {
  it("is laid in even steps", () => {
    const p = resample([{ x: 0, y: 0 }, { x: 1, y: 0 }], 0.1);
    expect(p.length).toBeGreaterThanOrEqual(10);
    expect(p[4].x - p[3].x).toBeCloseTo(0.1, 2);
  });
  it("trails, then finds its curl again and rests", () => {
    const c = createCable(100, 100, 150);
    shove(c.main[6], 300, -200);
    expect(stepCable(c, 1 / 60, 100, 100, 150, 0)).toBeGreaterThan(20);
    let speed = 99;
    for (let i = 0; i < 60 * 8; i++) speed = stepCable(c, 1 / 60, 100, 100, 150, 0);
    expect(speed).toBeLessThan(3);
  });
  it("is drawn in where there is little room", () => {
    const right = (room?: number) => Math.max(...createCable(0, 0, 100, room).forks.flat().map((n) => n.x));
    expect(right()).toBeLessThanOrEqual(REACH * 100);
    expect(right(60)).toBeLessThan(62);
  });
});

it("params fall back to the defaults", () => {
  expect(parseZuneParams({ size: "x" })).toEqual(ZUNE_DEFAULTS);
});
