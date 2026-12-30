import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { BAY, buildCity, buildFronts, buildThings, crossing, fromGrid, lotsOf, PER_BUILDING, PER_FRONT, toGrid } from "./city";
import { FRONT_H, FRONT_W, paintFronts, paintRoofs, ROOF, ROOFS, STYLES } from "./facades";
import { towerUnder } from "./hit";
import { project, roomFor, shrink, unproject, type Page } from "./layout";
import { eyeOver, letGo, lookAt, newLean, stepLean, turnBy } from "./lean";
import { cloudSheet, SHEET } from "./noise";
import { area, thin, towerAt, towersOf } from "./outline";
import { parseLetterTowersParams } from "./params";
import { REACH, shadeOf } from "./shade";
import { createStory, MORNING } from "./story";

/** Two lines of block letters: an O with a well and a bar above, a wide bar below, and a speck. */
const [W, H] = [200, 60];
function letters(): Uint8Array {
  const a = new Uint8Array(W * H);
  const box = (x0: number, y0: number, x1: number, y1: number, v = 255) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) a[y * W + x] = v;
  };
  box(10, 4, 50, 24);
  box(22, 10, 38, 18, 0);
  box(70, 4, 80, 24);
  box(20, 34, 180, 56);
  box(195, 50, 197, 52);
  return a;
}
const towers = towersOf(letters(), W, H);
const desk: Page = { ink: { left: 48, top: 195, width: 500, height: 107 }, width: 1440, height: 540, phone: false, words: { left: 0, top: 336, width: 567, height: 204 } };
const deskStill = { left: 480, top: 0, width: 960, height: 540 };
const room = roomFor(desk, deskStill);
const run = <T,>(g: Generator<void, T, void>): T => {
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
};

describe("the outline of the letters", () => {
  it("finds every letter in reading order, its well, and leaves specks out", () => {
    expect(towers).toHaveLength(3);
    expect(towers.map((t) => t.rings.length)).toEqual([2, 1, 1]);
    expect(towers[0].x0).toBeLessThan(towers[1].x0);
    expect(towers[2].y0).toBeGreaterThan(0.5);
    expect(area(towers[0].rings[0])).toBeGreaterThan(0);
    expect(area(towers[0].rings[1])).toBeLessThan(0);
  });
  it("knows a roof from a light well", () => {
    expect(towerAt(towers, 15 / W, 14 / H)).toBe(0);
    expect(towerAt(towers, 30 / W, 14 / H)).toBe(-1);
    expect(towerAt(towers, 75 / W, 14 / H)).toBe(1);
  });
  it("drops points that lie on a line", () => {
    const line = [0, 1, 2, 3].map((x) => ({ x, y: 0 }));
    expect(thin([...line, { x: 3, y: 3 }, { x: 0, y: 3 }], 0.1)).toHaveLength(4);
  });
});

describe("the room", () => {
  it("looks down above the title and keeps the roofs where the letters are", () => {
    expect(room.nadir.y).toBeLessThan(desk.ink.top);
    expect(project(room, room.nadir, 100, 200, 0)).toEqual({ x: 100, y: 200 });
    const deep = project(room, room.nadir, 100, 200, room.deep);
    const back = unproject(room, room.nadir, deep.x, deep.y, room.deep);
    expect(back.x).toBeCloseTo(100);
    expect(back.y).toBeCloseTo(200);
    expect(Math.hypot(deep.x - room.nadir.x, deep.y - room.nadir.y)).toBeLessThan(Math.hypot(100 - room.nadir.x, 200 - room.nadir.y) / 3);
  });
  it("leaves the still alone where he hangs clear, and lifts him over the title where he does not", () => {
    expect(shrink(desk, deskStill)).toEqual({ scale: 1, lift: 0 });
    const tall: Page = { ...desk, ink: { left: 32, top: 379, width: 500, height: 107 }, width: 820, height: 708 };
    const { scale } = shrink(tall, { left: -439, top: 0, width: 1259, height: 708 });
    expect(scale).toBeLessThan(0.75);
    expect(scale * 0.84 * 708).toBeLessThan(379);
  });
  it("draws nothing right of where the photograph has its own city", () => {
    expect(room.far).toBeLessThan(desk.width);
    expect(room.side[0]).toBeLessThan(room.side[1]);
  });
});

describe("the city", () => {
  const lots = lotsOf(room, towers);
  const city = buildCity(room, lots);
  it("turns the grid there and back", () => {
    const g = toGrid(room, 300, 120);
    const p = fromGrid(room, g.x, g.y);
    expect(p.x).toBeCloseTo(300);
    expect(p.y).toBeCloseTo(120);
    expect(toGrid(room, crossing(room).x, crossing(room).y)).toEqual({ x: 0, y: 0 });
  });
  it("builds the same city every time, with no house on the title's ground and none as high as a letter", () => {
    expect(buildCity(room, lots)).toEqual(city);
    const n = city.length / PER_BUILDING;
    expect(n).toBeGreaterThan(200);
    expect(n).toBeLessThan(6000);
    for (let i = 0; i < city.length; i += PER_BUILDING) {
      expect(city[i + 4]).toBeGreaterThan(60);
      const c = fromGrid(room, city[i], city[i + 1]);
      expect(lots.some((l) => c.x > l.left && c.x < l.left + l.width && c.y > l.top && c.y < l.top + l.height)).toBe(false);
    }
  });
  it("closes every front round its letter, in whole bays where it is long", () => {
    const fronts = buildFronts(room, towers);
    expect(fronts.length % PER_FRONT).toBe(0);
    let around = 0;
    for (let i = 0; i < fronts.length; i += PER_FRONT) {
      const [px, py, qx, qy, from, to, , style] = fronts.slice(i, i + PER_FRONT);
      around += qx - px + (qy - py);
      if (style >= 10) {
        expect(from % 1).toBe(0);
        expect(to % 1).toBe(0);
        expect(Math.hypot(qx - px, qy - py) / (to - from) / BAY).toBeCloseTo(1, 0);
      }
    }
    expect(around).toBeCloseTo(0, 2);
    expect(buildThings(room, towers).length % PER_FRONT).toBe(0);
  });
});

describe("the paint", () => {
  it("lights some windows, keeps more for when people come home, and never one brighter now than then", () => {
    const { light, skin } = run(paintFronts());
    expect(skin).toHaveLength(FRONT_W * FRONT_H * STYLES * 2);
    let [lit, home] = [0, 0];
    for (let i = 0; i < light.length; i += 4) {
      if (light[i] > 40) lit++;
      if (light[i + 1] > 40) home++;
      if (light[i] > light[i + 1]) throw new Error("lit now but dark when people are home");
    }
    expect(lit / (light.length / 4)).toBeGreaterThan(0.05);
    expect(home).toBeGreaterThan(lit * 1.5);
    expect(paintRoofs()).toHaveLength(ROOF * ROOF * ROOFS * 4);
  });
  it("makes clouds without a seam", () => {
    const sheet = run(cloudSheet());
    let worst = 0;
    for (let y = 0; y < SHEET; y++) worst = Math.max(worst, Math.abs(sheet[y * SHEET * 4] - sheet[(y * SHEET + SHEET - 1) * 4]));
    expect(worst).toBeLessThan(60);
  });
  it("throws the shadow of a letter up the page and nowhere else", () => {
    const s = shadeOf(letters(), W, H, desk.ink, 1);
    const at = (x: number, y: number) => s.data[Math.floor((y - s.box.top) / 2) * s.width + Math.floor((x - s.box.left) / 2)] / 255;
    const top = desk.ink.top + (4 / 60) * desk.ink.height;
    expect(at(48 + 187 + 9, top - 20)).toBeLessThan(40 / REACH);
    expect(at(52, 300)).toBe(1);
  });
});

describe("the lean", () => {
  const settle = (l: ReturnType<typeof newLean>, s = 6) => {
    for (let i = 0; i < s * 60; i++) stepLean(l, 1 / 60);
  };
  it("leans over the edge by itself and comes to rest at the room's own place", () => {
    const l = newLean(0.1);
    const before = eyeOver(room, l).nadir;
    l.opened = true;
    settle(l);
    const { nadir, eye } = eyeOver(room, l);
    expect(before.y).toBeGreaterThan(nadir.y);
    expect(nadir.x).toBeCloseTo(room.nadir.x, 0);
    expect(nadir.y).toBeCloseTo(room.nadir.y, 0);
    expect(eye).toBeCloseTo(room.eye, 0);
    expect(stepLean(l, 1 / 60)).toBe(false);
  });
  it("follows the pointer to a clear stop, never below the title, whatever is asked of it", () => {
    const l = newLean(1);
    l.opened = true;
    for (let i = 0; i < 900; i++) {
      lookAt(l, room, { x: Math.sin(i * 7) * 9000, y: Math.cos(i * 3) * 9000 });
      if (i % 90 === 0) l.held = !l.held;
      if (l.held) turnBy(l, room, Math.sin(i) * 5000);
      else letGo(l);
      stepLean(l, 1 / 30);
      const { nadir } = eyeOver(room, l);
      expect(nadir.y).toBeLessThanOrEqual(desk.ink.top + desk.ink.height * 0.42);
      expect(Math.abs(nadir.x - 298)).toBeLessThan(420);
    }
  });
  it("swings back when let go", () => {
    const l = newLean(1);
    l.opened = l.held = true;
    turnBy(l, room, 300);
    settle(l, 2);
    expect(l.turn.x).toBeGreaterThan(0.5);
    letGo(l);
    settle(l);
    expect(Math.abs(l.turn.x)).toBeLessThan(0.01);
  });
});

describe("the story", () => {
  const start = () => createStory(towers, 50, [{ tower: 0, bay: 1 }], createRng(4), 17);
  const pass = (s: ReturnType<typeof start>, seconds: number, each?: () => void) => {
    for (let i = 0; i < seconds * 30; i++) {
      s.step(1 / 30);
      each?.();
    }
  };
  it("puts one tower out from the roof down and everything is as before afterwards", () => {
    const s = start();
    s.touch(0);
    pass(s, 0.8);
    expect(s.houses[0].down).toBeGreaterThan(1);
    expect(s.houses[2].job).toBeNull();
    pass(s, 9);
    expect(s.houses.every((h) => h.down < 0 && h.up > 50 && h.back === 1 && h.more === 0)).toBe(true);
  });
  it("comes from the street the second time and takes all of them along; the third brings the morning", () => {
    const s = start();
    s.touch(0);
    pass(s, 9);
    s.touch(2);
    pass(s, 0.5);
    expect(s.houses[2].up).toBeLessThan(50);
    expect(s.houses.every((h) => h.job)).toBe(true);
    pass(s, 12);
    s.touch(1);
    pass(s, MORNING.sunFull + 0.5);
    expect(s.sea).toBeGreaterThan(0.99);
    expect(s.sun).toBeGreaterThan(0.99);
    pass(s, MORNING.end);
    expect([s.sea, s.sun, s.morning]).toEqual([0, 0, null]);
  });
  it("gives a tower in the dark its light back sooner when it is touched", () => {
    const [a, b] = [start(), start()];
    for (const s of [a, b]) {
      s.force(2, 0);
      pass(s, 2.4);
    }
    b.touch(0);
    pass(a, 1.6);
    pass(b, 1.6);
    expect(b.houses[0].back).toBeGreaterThan(a.houses[0].back);
  });
  it("lets it grow light once, slowly, however often somebody clicks", () => {
    const s = start();
    let [last, rises, up] = [0, 0, false];
    pass(s, 60, () => {
      for (let t = 0; t < 3; t++) s.touch(t);
      const light = s.sun + s.sea;
      expect(light - last).toBeLessThan(0.05);
      if (light > last + 1e-6 && !up) [rises, up] = [rises + 1, true];
      if (light < last - 1e-6) up = false;
      last = light;
    });
    expect(rises).toBeLessThanOrEqual(5);
  });
});

describe("under the pointer", () => {
  const eye = { nadir: room.nadir, eye: room.eye };
  it("finds the roof, the front on its way down, and nothing far off", () => {
    const x = desk.ink.left + 0.5 * desk.ink.width;
    expect(towerUnder(room, eye, towers, x, desk.ink.top + 0.75 * desk.ink.height)).toBe(2);
    const p = project(room, room.nadir, desk.ink.left + (30 / W) * desk.ink.width, desk.ink.top + (5 / H) * desk.ink.height, 60);
    expect(towerUnder(room, eye, towers, p.x, p.y)).toBe(0);
    expect(towerUnder(room, eye, towers, 900, 60)).toBe(-1);
  });
});

it("takes what a look sets and stays within bounds", () => {
  expect(parseLetterTowersParams({ lean: 9, every: "20" })).toEqual({ lean: 1.4, every: 20, traffic: 1 });
});
