import { describe, expect, it } from "vitest";
import { createRng, type LogoLedge, type Rect } from "../kit";
import { layOut, type HeroScene } from "./layout";
import { createLoot, stepLoot, throwHome } from "./loot";
import { createPlay, type Play } from "./play";

const box = (left: number, top: number, width: number, height: number): Rect => ({ left, top, width, height });
const ledge = { width: 1440, height: 540, phone: false, ink: box(48, 122, 390, 180), tops: new Float32Array(200).fill(4) } as LogoLedge;
const words = [box(48, 122, 390, 180), box(48, 334, 576, 46), box(48, 423, 314, 32)];
const hero = (): HeroScene => {
  const s = layOut(ledge, box(480, 0, 960, 540), box(480, 0, 960, 540), words, { left: 200, bottom: 90, lift: 0 }, 1, true);
  if (!s) throw new Error("no room");
  return s;
};
/** A play with a clock. `until` runs it on and says when `test` came true. */
const start = (seed = 7) => {
  const p = createPlay(createRng(seed));
  const s = hero();
  let now = 0;
  const go = (seconds: number, each?: (p: Play) => void) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      now += 1 / 60;
      p.step(s, 1 / 60, now);
      each?.(p);
    }
  };
  const until = (test: (p: Play) => boolean, most = 30): number => {
    for (let t = 0; t < most; t += 1 / 60) {
      if (test(p)) return t;
      go(1 / 60);
    }
    throw new Error(`waited ${most} s for nothing`);
  };
  go(0.1);
  return { p, go, until };
};

describe("the game", () => {
  it("lets out more at each press: his bill, then all of him, then wings", () => {
    const { p, go, until } = start();
    p.press();
    until((q) => q.act === "bill", 2);
    go(3);
    p.press();
    until((q) => q.act === "thief", 2);
    until((q) => q.out, 4);
    p.press();
    until((q) => !q.out && q.resting, 12);
    p.press();
    until((q) => q.act === "wings", 2.5);
    until((q) => q.wings.open > 0.9, 4);
  });
  it("tries again when it is pressed too quickly, and gets further when held shut too often", () => {
    const { p, go, until } = start();
    p.press();
    p.press();
    go(0.3);
    p.press();
    expect(p.goes).toBe(1);
    until((q) => q.act === "bill", 2);
    go(0.2);
    p.press();
    expect(p.goes).toBe(2);
  });
  it("snaps shut under the hand", () => {
    const { p, go, until } = start();
    p.press();
    until((q) => q.act === "bill" && q.body.lid > 0.5, 4);
    go(3);
    p.press();
    go(0.35);
    expect(p.body.lid).toBeLessThan(0.05);
    expect(p.body.open).toEqual([false, false]);
  });
  it.each([3, 11, 58])("takes the C and gives it back when he is sent home (seed %i)", (seed) => {
    const { p, until } = start(seed);
    p.force.thief();
    until((q) => q.loot.state === "held" || q.loot.state === "pocket", 14);
    p.press();
    until((q) => q.loot.state === "home", 8);
    until((q) => !q.out, 8);
  });
  it("gives the C back and goes home by itself when nobody presses", () => {
    const { p, until } = start();
    p.force.thief();
    until((q) => q.out, 4);
    until((q) => !q.out && q.loot.state === "home", 30);
  });
  it("opens as far as it is pulled and slams when let go", () => {
    const { p, go } = start();
    expect(p.grab()).toBe(true);
    p.pull(1.2);
    go(1);
    expect(p.body.lid).toBeCloseTo(1.2, 1);
    p.letDown();
    go(1);
    expect(p.body.lid).toBeLessThan(0.1);
  });
  it("cannot be opened by hand while the great thing is out", () => {
    const { p, until } = start();
    p.force.wings();
    until((q) => q.wings.open > 0.5, 4);
    expect(p.grab()).toBe(false);
    until((q) => q.wings.open === 0 && q.act !== "wings", 8);
  });
  it.each(["claws", "bill", "thief", "wings"] as const)("falls asleep some time after '%s', with every number whole", (act) => {
    const { p, go, until } = start(21);
    p.force[act]();
    go(4, (q) => expect(q.bones.rows.every(Number.isFinite)).toBe(true));
    until((q) => q.resting && !q.stirs(), 60);
  });
  it("shows a composed picture to those who want no motion", () => {
    const { p } = start();
    p.settle(hero());
    expect(p.body.lid).toBeGreaterThan(0.04);
    expect(p.beast.hands.every((h) => h.goal.on === "rim")).toBe(true);
  });
});

describe("the letter", () => {
  it("flies home and snaps in once", () => {
    const l = createLoot();
    throwHome(l, 700, 400);
    let snaps = 0;
    for (let i = 0; i < 120; i++) if (stepLoot(l, { x: 340, y: 140 }, 1 / 60)) snaps++;
    expect(snaps).toBe(1);
    expect(l).toMatchObject({ state: "home", x: 340, y: 140, size: 1 });
  });
});
