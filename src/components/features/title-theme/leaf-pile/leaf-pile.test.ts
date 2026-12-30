import { describe, expect, it, vi } from "vitest";
import { createRng, type Rect } from "../kit";
import { State } from "./flight";
import { release, stroke } from "./hand";
import { createInstances, ROOM } from "./instances";
import { free, sceneOf, type Hero, type Scene } from "./layout";
import { leafShape } from "./outline";
import { DRESSES } from "./paint";
import { LEAF_PILE_DEFAULTS, parseLeafPileParams } from "./params";
import { createPlay, MOST, type Play } from "./pile";
import { go, quietFor, stepPlay, wave } from "./play";
import { halfAt, slotsOf } from "./slots";

// Long simulations: seconds alone, more with every other test beside them.
vi.setConfig({ testTimeout: 30_000 });

const box = (left: number, top: number, width: number, height: number): Rect => ({ left, top, width, height });
/** The text under the title, as measured on the real page. */
const text = (left: number, top: number): Rect[] => [box(left + 14, top, 560, 18), box(left + 14, top + 22.75, 211, 18), box(left, top + 55.5, 208, 19), box(left + 13, top + 90.5, 288, 24), box(left, top + 130.5, 136, 30.5)];
const HEROES: Record<string, Hero> = {
  "1440": { width: 1440, height: 540, phone: false, ink: box(48, 205, 498, 108), rows: text(48, 347), photo: box(480, 0, 960, 540) },
  "1024": { width: 1024, height: 461, phone: false, ink: box(48, 126, 498, 108), rows: text(48, 268), photo: box(205, 0, 819, 461) },
  "820": { width: 820, height: 708, phone: false, ink: box(32, 389, 498, 108), rows: text(32, 523), photo: box(-439, 0, 1259, 708) },
  "768": { width: 768, height: 614, phone: false, ink: box(32, 295, 498, 108), rows: text(32, 429), photo: box(-324, 0, 1092, 614) },
  "390": { width: 390, height: 432, phone: true, ink: box(65, 187, 260, 56), rows: [box(30, 258, 324, 15), box(30, 277, 338, 15), box(91, 303, 208, 19), box(51, 334, 288, 24), box(127, 370, 136, 30.5)], photo: box(0, 0, 390, 219) },
};
const at = (name: string): Scene => {
  const l = sceneOf(HEROES[name]);
  if (!l) throw new Error(`no scene at ${name}`);
  return l;
};
const quietPlay = (l: Scene, seed: number): Play => Object.assign(createPlay(l, null, seed, LEAF_PILE_DEFAULTS), { nextGust: 1e9, nextIdle: 1e9 });
/** Runs on until nothing moves; how long that took. */
const settle = (p: Play, most = 40): number => {
  let t = 0;
  do {
    stepPlay(p, 1 / 60);
    t += 1 / 60;
  } while (p.busy && t < most);
  return t;
};
const everyLeafAtHome = (p: Play): void => {
  expect(p.leaves.filter((q) => q.state !== State.Rest)).toHaveLength(0);
  expect(new Set(p.leaves.map((q) => q.slot)).size).toBe(p.leaves.length);
  p.leaves.forEach((q, i) => {
    expect(p.who[q.slot]).toBe(i);
    expect(Math.hypot(q.x - p.slots[q.slot].x, q.y - p.slots[q.slot].y)).toBeLessThan(0.01);
  });
};

describe("the place", () => {
  it.each(Object.keys(HEROES))("keeps both faces whole and clear of the title at %s", (name) => {
    const l = at(name);
    for (const f of l.faces) {
      expect(f.x + f.rx).toBeLessThanOrEqual(l.width + 1);
      expect(f.x - f.rx > l.ink.left + l.ink.width || f.y + f.ry < l.ink.top + 2 || f.y - f.ry > l.ink.top + l.ink.height).toBe(true);
    }
  });

  it("moves the still only where a face would lie under the title", () => {
    expect(at("1440")).toMatchObject({ shift: 0, scale: 1 });
    expect(at("390")).toMatchObject({ shift: 0, scale: 1 });
    expect(at("820").shift).toBeGreaterThan(200);
    expect(at("820").scale).toBeGreaterThanOrEqual(0.8);
  });

  it("asks for a title and a picture", () => {
    expect(sceneOf({ ...HEROES["1440"], ink: box(0, 0, 0, 0) })).toBeNull();
    expect(sceneOf({ ...HEROES["1440"], photo: box(0, 0, 0, 0) })).toBeNull();
  });

  it.each(Object.keys(HEROES))("lays no leaf on text or on a face at %s", (name) => {
    const l = at(name);
    const slots = slotsOf(l, null, 3);
    expect(slots.length).toBeGreaterThan(90);
    for (const q of slots) expect(free(l, q.x, q.y, 2)).toBe(true);
  });

  it("covers at most the feet of the letters", () => {
    const l = at("1440");
    const foot = l.ink.top + l.ink.height;
    for (const q of slotsOf(l, null, 3)) if (q.kind === "drift") expect(q.y - halfAt(l.s, q.d) * 0.5).toBeGreaterThan(foot - 0.4 * l.ink.height);
  });
});

describe("the pile", () => {
  it.each([["1440", 0], ["1440", 1], ["1440", 2], ["1024", 1], ["820", 0], ["820", 2], ["768", 1], ["768", 2], ["390", 0], ["390", 1], ["390", 2]] as const)("takes every leaf back at %s after go %i", (name, turn) => {
    for (const seed of [3, 8, 33]) {
      const l = at(name);
      const p = quietPlay(l, seed);
      p.goes = turn;
      go(p, l.crown.x, l.crown.y + 60 * l.s);
      stepPlay(p, 1 / 60);
      expect(p.busy).toBe(true);
      expect(settle(p)).toBeLessThan(30);
      everyLeafAtHome(p);
      expect(quietFor(p)).toBeGreaterThan(0);
    }
  });

  it("settles after a gust, and after a hand that ploughs and throws", () => {
    const l = at("1440");
    const p = quietPlay(l, 5);
    settle(p);
    wave(p, -1, 1);
    expect(settle(p)).toBeLessThan(25);
    everyLeafAtHome(p);
    Object.assign(p.hand, { x: l.crown.x - 90, y: l.crown.y + 90, down: true });
    for (let i = 0; i < 40; i++) {
      stroke(p, l.crown.x - 90 + i * 5, l.crown.y + 90, 300, 0);
      stepPlay(p, 1 / 60);
    }
    expect(p.hand.held).toBeGreaterThan(5);
    expect(release(p, 60, -900)).toBe(true);
    const top = l.crown.y;
    let high = 1e9;
    for (let i = 0; i < 60; i++) {
      stepPlay(p, 1 / 60);
      for (const q of p.leaves) high = Math.min(high, q.y);
    }
    expect(high).toBeLessThan(top - 60);
    expect(settle(p)).toBeLessThan(30);
    everyLeafAtHome(p);
  });

  it("stands thirty clicks in three seconds, and no leaf ever crosses the middle of a face", () => {
    const l = at("1440");
    const p = quietPlay(l, 9);
    const many = p.leaves.length;
    for (let i = 0; i < 180; i++) {
      if (i % 6 === 0) go(p, l.crown.x + Math.sin(i) * 90, l.crown.y + 60);
      stepPlay(p, 1 / 60);
      for (const f of l.faces) for (const q of p.leaves) expect(Math.hypot((q.x - f.x) / f.rx, (q.y - f.y) / f.ry)).toBeGreaterThan(0.8);
    }
    settle(p);
    everyLeafAtHome(p);
    expect(p.leaves).toHaveLength(many);
  });

  it("lets the light in the column only grow slowly, however fast somebody clicks", () => {
    const l = at("1440");
    const p = quietPlay(l, 4);
    let last = 0;
    let most = 0;
    for (let i = 0; i < 60 * 14; i++) {
      go(p, l.crown.x, l.crown.y + 60);
      stepPlay(p, 1 / 60);
      expect(p.glow - last).toBeLessThanOrEqual(1 / 60 / 1.6 + 1e-9);
      last = p.glow;
      most = Math.max(most, last);
    }
    expect(most).toBeGreaterThan(0.6);
  });

  it("puts leaves on the letters after the third go, and takes them off again", () => {
    const l = at("1440");
    const p = quietPlay(l, 3);
    p.goes = 2;
    go(p, l.crown.x, l.crown.y + 60);
    for (let i = 0; i < 60 * 12; i++) stepPlay(p, 1 / 60);
    const onLetters = () => p.leaves.filter((q) => q.slot >= 0 && p.slots[q.slot].kind === "hat").length;
    expect(onLetters()).toBeGreaterThan(8);
    p.hatUntil = p.time;
    settle(p);
    expect(onLetters()).toBe(0);
  });

  it("draws every leaf, back to front, within its room", () => {
    const p = quietPlay(at("1440"), 3);
    const n = createInstances().fill(p, 1);
    expect(p.leaves.length).toBeLessThanOrEqual(MOST);
    expect(n).toBeGreaterThanOrEqual(p.leaves.length);
    expect(n).toBeLessThanOrEqual(ROOM);
  });
});

describe("the leaves", () => {
  it("are of four kinds, and no two are cut alike", () => {
    expect(new Set(DRESSES.map((d) => d.species)).size).toBe(4);
    const rng = createRng(77);
    const cut = DRESSES.map((d) => leafShape(d.species, rng));
    expect(new Set(cut.map((c) => JSON.stringify(c.rim.slice(0, 6)))).size).toBe(DRESSES.length);
    for (const c of cut) {
      expect(c.rim.length).toBeGreaterThan(20);
      expect(c.veins.length).toBeGreaterThan(4);
      for (const [x, y] of c.rim) expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
    }
  });

  it("clamps its params", () => {
    expect(parseLeafPileParams({ size: 9, wind: 0, every: 1 })).toEqual({ size: 1.3, wind: 0.5, every: 6 });
    expect(parseLeafPileParams({})).toEqual(LEAF_PILE_DEFAULTS);
  });
});
