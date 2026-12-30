import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { contains, runFrom, shapeOf, GRID } from "./field";
import { newFlare, nook, seat, setMode, stepFlare, tipOf, toss } from "./flare";
import { burning, layLine, lineBusy, nearestNode, refill, setFire } from "./line";
import { noiseTile } from "./noise";
import { BAT, doors, MAN, manLeft } from "./outline";
import { FIRE_BAT_DEFAULTS, parseFireBatParams } from "./params";
import { batAt, EMBER_REST, kindOf, light, newShow, settle, wantsFlare } from "./sequence";
import { spark, stepSparks, writeSparks, type Spark } from "./sparks";

const ink = { left: 48, top: 187, width: 499, height: 115 };
/** "THE DARK" ends at 427 of 499, "KNIGHT RISES" goes on. */
const tops = Float32Array.from({ length: 499 }, (_, x) => (x > 64 && x < 427 ? 0 : 66));
const plan = { ink, text: [{ left: 48, top: 334, width: 576, height: 46 }], doors: [[640, 350], [700, 300], [760, 420]].map(([x, y]) => ({ x, y })), hero: { width: 1440, height: 540 }, phone: false, dropX: 612 };
const lay = () => {
  const line = layLine(plan, createRng(7));
  if (!line) throw new Error("no line");
  return line;
};

describe("the bat in the photograph", () => {
  it("lets fire in only where he does not stand", () => {
    expect(doors().length).toBeGreaterThan(20);
    for (const [x, y] of doors()) expect(contains(MAN, x, y)).toBe(false);
  });
  it("knows where he begins", () => {
    expect(manLeft(300, 330)).toBeGreaterThan(500);
    expect(manLeft(300, 330)).toBeLessThan(700);
  });
  it("runs from the door through the whole shape", () => {
    const shape = shapeOf(BAT);
    const run = runFrom(shape, 133, 489);
    const cell = (x: number, y: number) => run[Math.floor((y / 720) * GRID[1]) * GRID[0] + Math.floor((x / 1280) * GRID[0])];
    expect(cell(200, 470)).toBeLessThan(cell(420, 420));
    expect(cell(420, 420)).toBeLessThan(cell(900, 150));
  });
});

describe("the flare's seat", () => {
  it("is the step the first line leaves over the second", () => {
    expect(nook(ink, tops).left).toBeCloseTo(48 + 427, 0);
    expect(nook(ink, tops).level).toBeCloseTo(187 + 66, 0);
    const s = seat({ ink, tops, limit: () => 900, phone: false });
    expect(s.y + s.width / 2).toBeCloseTo(253.6, 0);
    expect(s.length).toBeGreaterThan(110);
  });
  it("moves onto the first line when he stands behind the title's end", () => {
    const s = seat({ ink, tops, limit: () => 520, phone: false });
    expect(s.y).toBeLessThan(187);
    expect(s.x + s.length / 2).toBeLessThan(570);
  });
  it("guesses when the logo cannot be read", () => {
    expect(nook(ink, null).left).toBeGreaterThan(400);
  });
});

describe("the flare's flight", () => {
  it("comes down with its burning end on the target", () => {
    const s = seat({ ink, tops, limit: () => 900, phone: false });
    const f = newFlare(s);
    toss(f, { x: 900, y: 300 }, s, 1, 60);
    let landed = false;
    let highest = Infinity;
    for (let i = 0; i < 80 && !landed; i++) {
      landed = stepFlare(f, 1 / 60, s, null);
      highest = Math.min(highest, f.y);
    }
    expect(landed).toBe(true);
    expect(highest).toBeLessThan(s.y);
    const tip = tipOf(f, s.length);
    expect(Math.hypot(tip.x - 900, tip.y - 300)).toBeLessThan(12);
  });
  it("follows the hand", () => {
    const s = seat({ ink, tops, limit: () => 900, phone: false });
    const f = newFlare(s);
    setMode(f, "held");
    for (let i = 0; i < 60; i++) stepFlare(f, 1 / 60, s, { x: 700, y: 400, vx: 0, vy: 0 });
    expect(Math.hypot(f.x - 700, f.y - 400)).toBeLessThan(s.length * 0.3);
  });
});

describe("the trail", () => {
  it("runs between title and tagline to the bat", () => {
    const line = lay();
    expect(line.n).toBeGreaterThan(40);
    const under = nearestNode(line, 300, 318);
    expect(under.far).toBeLessThan(14);
    expect(Math.hypot(line.door.x - 640, line.door.y - 350)).toBeLessThan(1);
  });
  it("catches from the touched spot outwards, burns out, and can be laid again", () => {
    const line = lay();
    const from = nearestNode(line, 560, 312).i;
    const gate = setFire(line, from, 10, createRng(1));
    expect(gate).toBeGreaterThan(10);
    expect(gate).toBeLessThan(11.6);
    expect(line.lit[0]).toBeGreaterThan(line.lit[from]);
    expect(burning(line, from, 9.9)).toBe(0);
    expect(burning(line, from, 10.5)).toBeGreaterThan(0.2);
    expect(lineBusy(line, 40)).toBe(false);
    refill(line, createRng(2));
    expect(burning(line, from, 10.5)).toBe(0);
  });
});

describe("the show", () => {
  it("goes up, burns out and leaves embers", () => {
    const show = newShow();
    expect(batAt(show, 5).ember).toBe(EMBER_REST);
    expect(light(show, 5)).toBe(true);
    expect(light(show, 6)).toBe(false);
    expect(batAt(show, 9).burn).toBe(1);
    expect(batAt(show, 40).burn).toBe(0);
    expect(wantsFlare(show, 9)).toBe(false);
    expect(settle(show, 9)).toBe(false);
    expect(settle(show, 60)).toBe(true);
    expect(wantsFlare(show, 60)).toBe(true);
  });
  it("brings snow the second time and loses him the third", () => {
    expect([1, 2, 3, 4].map(kindOf)).toEqual(["plain", "snow", "gone", "plain"]);
    const show = { go: 3, at: 0 };
    expect(batAt(show, 5).gone).toBe(1);
    expect(batAt(show, 60).gone).toBe(0);
    expect(batAt({ go: 2, at: 0 }, 6).snow).toBeGreaterThan(0.5);
  });
});

describe("sparks", () => {
  it("end at their floor or with their life", () => {
    const rng = createRng(3);
    const list: Spark[] = [spark(rng, "drop", 10, 0, 0, 0, { floor: 40 }), spark(rng, "spit", 0, 0, 10, 0), spark(rng, "flake", 0, 0, 0, 20)];
    const landed: number[] = [];
    for (let i = 0; i < 60; i++) stepSparks(list, 1 / 60, (s) => landed.push(s.x));
    expect(landed).toEqual([10]);
    expect(list.map((s) => s.kind)).toEqual(["flake"]);
    const out = new Float32Array(64);
    expect(writeSparks(list, out, () => 1, 1)).toBe(1);
    expect(out[7]).toBeGreaterThan(0);
  });
});

describe("noise and params", () => {
  it("has a tile around the middle that uses its range", () => {
    const t = noiseTile(27);
    const mean = t.reduce((a, b) => a + b, 0) / t.length;
    expect(Math.abs(mean - 127)).toBeLessThan(12);
  });
  it("reads its params", () => {
    expect(parseFireBatParams({})).toEqual(FIRE_BAT_DEFAULTS);
    expect(parseFireBatParams({ sparks: 0 }).sparks).toBe(0);
  });
});
