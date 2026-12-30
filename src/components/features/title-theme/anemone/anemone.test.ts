import { describe, expect, it } from "vitest";
import { clearOf, createRng, type Rect } from "../kit";
import { bodyBox, findSeat, fishLength, spotCircles, STILL_FISH } from "./layout";
import { OUTLINES } from "./masks";
import { createLife, notice, project, setOff, stepLife, unproject, windUp } from "./motion";
import { joyLoop, routeSeconds, sampleRoute, timed, titleLap } from "./path";
import { findWay, HOLE, leanAt, makeWater, openWater, type Water } from "./places";

interface Page {
  name: string;
  width: number;
  height: number;
  phone: boolean;
  picture: Rect;
  ink: Rect;
  words: Rect[];
}
const R = (left: number, top: number, width: number, height: number): Rect => ({ left, top, width, height });
/** Measured on the page at each size. */
const PAGES: Page[] = [
  { name: "desk", width: 1440, height: 540, phone: false, picture: R(480, 0, 960, 540), ink: R(48, 144, 455, 180), words: [R(48, 356, 533, 23), R(48, 422, 314, 32), R(48, 466, 121, 42)] },
  { name: "tablet", width: 1024, height: 461, phone: false, picture: R(205, 0, 819, 461), ink: R(48, 65, 455, 180), words: [R(48, 277, 533, 23), R(48, 343, 314, 32), R(48, 387, 121, 42)] },
  { name: "phone", width: 390, height: 467, phone: true, picture: R(0, 0, 390, 219), ink: R(94, 187, 202, 80), words: [R(16, 279, 358, 40), R(38, 353, 314, 32), R(135, 393, 121, 42)] },
];
function scene(p: Page) {
  const fish = spotCircles(p.picture, STILL_FISH);
  const seat = findSeat({ ...p, words: [...p.words, p.ink], fish, size: 1 });
  if (!seat) throw new Error(`no seat on ${p.name}`);
  const length = fishLength(seat);
  return { fish, seat, length, water: makeWater({ ...p, seat, length, bodies: fish }) };
}
const reachable = (w: Water, to: string) => findWay(w, "home", to, () => 0.5).length > 1;

describe.each(PAGES)("the anemone on $name", (p) => {
  const { fish, seat, length, water } = scene(p);

  it("sits inside the hero, clear of every word and both fish", () => {
    const b = bodyBox(seat);
    expect(b.left).toBeGreaterThanOrEqual(-1);
    expect(b.left + b.width).toBeLessThanOrEqual(p.width);
    const middle = R(seat.x - seat.r, seat.y - seat.r * 0.4, seat.r * 2, seat.r * 0.8);
    expect(clearOf(middle, [...p.words, p.ink, ...fish])).toBe(true);
  });

  it("offers at least four hiding places, each on screen, behind something, and with a way there and back", () => {
    expect(water.spots.length).toBeGreaterThanOrEqual(4);
    expect(water.spots.some((s) => s.id === "tube")).toBe(true);
    for (const s of water.spots) {
      expect(s.hidden.z).toBeLessThan(-12);
      expect(s.out.x).toBeGreaterThan(0);
      expect(s.out.x).toBeLessThan(p.width);
      expect(s.out.y).toBeGreaterThan(0);
      expect(s.out.y).toBeLessThan(p.height);
      expect(reachable(water, s.gate)).toBe(true);
      expect(findWay(water, s.gate, "home", () => 0.5).at(-1)).toBe(water.nodes.home);
    }
  });

  it("never swims across the fish of the still on this side of them", () => {
    const rnd = createRng(7);
    for (let i = 0; i < 60; i++) {
      const spot = water.spots[i % water.spots.length];
      const route = timed(findWay(water, "home", spot.gate, rnd), 700);
      // The start is his own home, right under one of them.
      for (let t = 0.25; t < routeSeconds(route); t += 0.02) {
        const at = sampleRoute(route, t);
        if (at.z < 0) continue;
        for (const c of fish) expect(Math.hypot(at.x - c.x, at.y - c.y)).toBeGreaterThan(c.r * 0.85);
      }
    }
  });

  it("loops for joy in open water", () => {
    for (const s of water.spots) {
      const at = openWater(water.nodes[s.gate], length, fish, p.words, p.width, p.height);
      for (const q of joyLoop(at, length, 1)) {
        expect(q.x).toBeGreaterThan(0);
        expect(q.x).toBeLessThan(p.width);
        expect(q.y).toBeLessThan(p.height);
      }
    }
  });

  it("goes home through the O, small enough to fit", () => {
    const hole = { x: p.ink.left + p.ink.width * HOLE.u, y: p.ink.top + p.ink.height * HOLE.v, r: p.ink.width * HOLE.r };
    const lap = titleLap({ ink: p.ink, hole, home: water.nodes.home, length, phone: p.phone });
    const through = lap.find((s) => s.x === hole.x && s.y === hole.y);
    expect(through && through.s * length * 0.45).toBeLessThan(hole.r * 2);
    expect(lap.at(-1)).toBe(water.nodes.home);
  });
});

describe("hide and seek", () => {
  const { seat, length, water } = scene(PAGES[0]);
  const lens = { x: 720, y: 227 };
  const run = (life = createLife(), seconds = 1, each: (event: ReturnType<typeof stepLife>) => void = () => undefined) => {
    for (let t = 0; t < seconds; t += 1 / 60) each(stepLife(life, 1 / 60, seat, lens, createRng(3)));
    return life;
  };

  it("leaves within a quarter of a second of the click, hides, and is easy to see within three", () => {
    const life = createLife();
    windUp(life);
    let left = 0;
    const seen: string[] = [];
    for (let i = 0; i < 600; i++) {
      const event = stepLife(life, 1 / 60, seat, lens, createRng(3));
      if (event) seen.push(event);
      if (event === "burst") {
        left = i / 60;
        const spot = water.spots[0];
        setOff(life, timed([life.place, ...findWay(water, "home", spot.gate, () => 0.5).slice(1), spot.hidden], 750), spot, false);
      }
      if (life.mode === "hide" && life.t > 2.5 && life.t < 2.55) expect(Math.hypot(life.place.x - water.spots[0].hidden.x, life.place.y - water.spots[0].hidden.y)).toBeGreaterThan(length * 0.4);
    }
    expect(left).toBeLessThan(0.25);
    expect(seen).toEqual(["burst", "hid"]);
  });

  it("leans out further the longer he waits", () => {
    expect(leanAt(0)).toBe(0);
    expect(leanAt(1)).toBeLessThan(leanAt(2.5));
    expect(leanAt(2.5)).toBeLessThan(leanAt(4));
  });

  it("leans out for a slow hand and ducks from a fast one", () => {
    const calm = createLife();
    notice(calm, -40, 0, 120, 0.6);
    const scared = createLife();
    notice(scared, -40, 0, 1800, 0.6);
    expect(run(calm, 0.8).peek).toBeGreaterThan(0.7);
    expect(run(scared, 0.5).peek).toBeLessThan(-0.5);
  });

  it("puts a place on screen back where it came from", () => {
    const w = unproject(lens, { x: 300, y: 90, z: -78, s: 1 });
    const back = project(lens, w, 1);
    expect(back.x).toBeCloseTo(300);
    expect(back.y).toBeCloseTo(90);
  });
});

it("has an outline inside the picture for everything he hides behind", () => {
  const shapes = Object.values(OUTLINES);
  expect(shapes.length).toBeGreaterThanOrEqual(6);
  for (const n of shapes.flat(3)) expect(n).toBeGreaterThanOrEqual(-400);
});
