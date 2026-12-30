import { describe, expect, it } from "vitest";
import { angleFor, atRest, isShut, letGo, newDoor, press, pull, step, tap, WIDE } from "./door";
import { type DoorScene, lineAt, litAt, onHill, placeDoor, RING } from "./layout";
import { FLOWER, KIND, plant } from "./meadow";
import { bloomAt, BLOOM_TIME, thirdGo } from "./play";
import { blow, COLS, gust, isCalm, newSheet, newWind, ROWS, stepSheet, stepWind } from "./wind";

const wide = placeDoor({ width: 1440, height: 540, pic: { left: 480, top: 0, width: 960, height: 540 }, phone: false, size: 0.228, ink: { left: 48, top: 141, width: 499, height: 161 }, rows: [{ left: 48, top: 335, width: 572, height: 42 }] });
const tablet = placeDoor({ width: 820, height: 708, pic: { left: -220, top: 0, width: 1260, height: 708 }, phone: false, size: 0.228, ink: { left: 32, top: 326, width: 495, height: 160 }, rows: [] });
const small = placeDoor({ width: 1024, height: 460, pic: { left: 206, top: 0, width: 818, height: 460 }, phone: false, size: 0.228, ink: { left: 48, top: 60, width: 499, height: 161 }, rows: [{ left: 48, top: 254, width: 576, height: 42 }] });
const phone = placeDoor({ width: 390, height: 219, pic: { left: 0, top: 0, width: 390, height: 219 }, phone: true, size: 0.228, ink: { left: 70, top: 187, width: 250, height: 80 }, rows: [] });

describe("round-door layout", () => {
  it("keeps the door on the hero, off the title and off the wizard", () => {
    const hem = (s: DoorScene) => s.pic.left + 0.672 * s.pic.width;
    for (const s of [wide, tablet, small, phone]) {
      expect(s.y - RING * s.r).toBeGreaterThan(0);
      expect(s.x - RING * s.r).toBeGreaterThan(0);
      expect(s.x + s.r).toBeLessThan(hem(s));
      expect(lineAt(s.crest, s.x)).toBeLessThan(s.y - RING * s.r);
    }
    expect(wide.x - RING * wide.r).toBeGreaterThan(547);
    expect(tablet.y + tablet.r).toBeLessThan(326);
    expect(phone.y + phone.r).toBeLessThan(187);
  });
  it("goes up the hill when a line of text would run into the door", () => {
    expect(small.y + RING * small.r).toBeLessThan(254);
    expect(small.x - RING * small.r).toBeGreaterThan(547);
    expect(small.r).toBeGreaterThan(60);
  });
  it("dims the grass behind text and knows where the hill is", () => {
    expect(litAt(wide, 580, 350)).toBeLessThan(0.5 * litAt(wide, 580, 480));
    expect(onHill(wide, wide.x, wide.y)).toBe(true);
    expect(onHill(wide, 1250, 110)).toBe(false);
  });
});

describe("round-door meadow", () => {
  const made = plant(wide);
  const rows = (d: Float32Array) => Array.from({ length: d.length / 12 }, (_, i) => d.subarray(i * 12, i * 12 + 12));
  it("grows far to near, outside the doorway", () => {
    for (const part of [rows(made.back), rows(made.front).slice(620)]) expect(part.every((b, i) => !i || b[1] >= part[i - 1][1] - 0.51)).toBe(true);
    expect([...rows(made.back), ...rows(made.front)].every((b) => Math.hypot(b[0] - wide.x, b[1] - wide.y) > 1.1 * wide.r)).toBe(true);
  });
  it("shows some flowers and keeps most for the bloom", () => {
    const heads = [...rows(made.back), ...rows(made.front)].filter((b) => b[10] === KIND.head);
    const late = heads.filter((b) => b[11] >= FLOWER.late);
    expect(heads.length - late.length).toBeGreaterThan(60);
    expect(late.length).toBeGreaterThan(heads.length / 2);
  });
});

describe("round-door play", () => {
  it("opens by the knob, by a tap, and comes to rest shut", () => {
    const d = newDoor();
    press(d);
    pull(d, angleFor(0, 0.9, 0));
    for (let i = 0; i < 120; i++) step(d, 1 / 60, 8);
    expect(d.a).toBeGreaterThan(1);
    letGo(d);
    for (let i = 0; i < 180; i++) step(d, 1 / 60, 8);
    expect(d.a).toBeCloseTo(WIDE, 1);
    tap(d);
    for (let i = 0; i < 480; i++) step(d, 1 / 60, 8);
    expect(isShut(d) && atRest(d)).toBe(true);
    expect(d.goes).toBe(1);
  });
  it("lets the wind and the hand's track settle to nothing", () => {
    const w = newWind();
    gust(w, 1440, 540, 1, 600);
    gust(w, 1440, 540, 1, -600);
    blow(w, 700, 300, 1);
    for (let i = 0; i < 60 * 9; i++) stepWind(w, 1 / 60, 1440, 540);
    expect(isCalm(w)).toBe(true);
    const s = newSheet();
    const at = (Math.floor(ROWS / 2) * COLS + 38) * 4;
    for (let i = 0; i < 12; i++) stepSheet(s, 1 / 60, { x: 36, y: ROWS / 2, vx: 0, wide: 5, tall: 5, deep: 1 });
    expect(s.out[at]).toBeGreaterThan(0.3);
    expect(s.out[at + 1]).toBeGreaterThan(0.3);
    for (let i = 0; i < 60 * 5; i++) stepSheet(s, 1 / 60, null);
    expect(s.moving).toBe(false);
    expect(Math.abs(s.out[at])).toBeLessThan(0.01);
  });
  it("blooms on every third go and closes again", () => {
    expect([1, 2, 3, 4, 5, 6].map(thirdGo)).toEqual([false, false, true, false, false, true]);
    expect(bloomAt(-1)).toBe(0);
    expect(bloomAt(6)).toBe(1);
    expect(bloomAt(BLOOM_TIME)).toBe(0);
  });
});
