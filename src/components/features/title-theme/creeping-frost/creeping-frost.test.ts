import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { CELL, CHANNELS, createCold } from "./cold";
import { boxOf, breakFrom, hairCrack, within } from "./cracks";
import { hangIcicles, plantCrystals, toLetters } from "./crystals";
import { CHIP, createDebris, DUST } from "./debris";
import { growCrust, load } from "./crust";
import { growFerns } from "./ferns";
import { birthOf, fernRoots, spanFor } from "./ground";
import { along, alongAt, clearance, FIGURE, polygonDistance, roomFor } from "./layout";
import { FINE, outlineOf, PAD } from "./letters";
import { parseFrostParams } from "./params";
import { RIDGE } from "./segments";
import { createStory } from "./story";
import { createWinter } from "./winter";

function run<T>(g: Generator<void, T, void>): T {
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}
const INK = { left: 48, top: 160, width: 200, height: 60 };
const WORDS = [{ left: 48, top: 250, width: 220, height: 20 }];
const room = roomFor({ ink: INK, width: 600, height: 340, words: WORDS, figure: FIGURE.map(([u, v]) => ({ x: 300 + u * 500, y: v * 340 })), phone: false });

/** Four block letters in one line, a thinner line below them. */
function outline() {
  const [w, h] = [(INK.width + PAD * 2) * FINE, (INK.height + PAD * 2) * FINE];
  const alpha = new Uint8ClampedArray(w * h);
  const block = (x: number, y: number, bw: number, bh: number) => {
    for (let j = (y + PAD) * FINE; j < (y + PAD + bh) * FINE; j++) alpha.fill(255, j * w + (x + PAD) * FINE, j * w + (x + PAD + bw) * FINE);
  };
  for (let i = 0; i < 4; i++) block(i * 52, 0, 40, 34);
  block(30, 46, 140, 12);
  return run(outlineOf(alpha, w, h, 40));
}
const letters = outline();
const span = spanFor(room);
const ferns = () => run(growFerns({ width: room.stage.width, height: room.stage.height, k: room.k, clear: (x, y) => clearance(room, x, y) }, fernRoots(letters, room, createRng(3)), createRng(4), span));
const crust = run(growCrust(letters, room, 1, createRng(7)));
const winterOf = () => createWinter(letters, room, crust, createRng(5));
const storyOf = (w: ReturnType<typeof winterOf>) => createStory(letters, room, w, parseFrostParams(undefined), createRng(6));

function play(s: ReturnType<typeof storyOf>, from: number, to: number, each?: () => void): string {
  let pace = "rest";
  for (let t = from; t < to; t += 1 / 60) {
    pace = s.step(t, 1 / 60);
    each?.();
  }
  return pace;
}

describe("where ice may be", () => {
  it("keeps the words and the man free", () => {
    expect(clearance(room, 100, 260)).toBeLessThan(0);
    expect(clearance(room, 300 + 0.45 * 500, 0.3 * 340)).toBeLessThan(0);
    expect(clearance(room, 60, 60)).toBeGreaterThan(20);
    expect(room.floor).toBeLessThan(250);
  });
  it("measures to a polygon's edge from both sides", () => {
    const square = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
    expect(polygonDistance(square, 5, 5)).toBe(-5);
    expect(polygonDistance(square, 13, 14)).toBe(5);
  });
});

describe("what grows", () => {
  it("lets no fern into the words, and every one be born after its root", () => {
    const { ridges } = ferns();
    expect(ridges.count).toBeGreaterThan(300);
    for (let i = 0; i < ridges.count; i++) {
      const [x0, y0, , , , , t0, t1] = ridges.data.subarray(i * RIDGE, i * RIDGE + RIDGE);
      expect(clearance(room, x0, y0)).toBeGreaterThan(-9);
      expect(t1).toBeGreaterThanOrEqual(t0);
    }
  });
  it("lies thick at one end, thin at the other, and on no word and not on the man", () => {
    const most = (x0: number, x1: number) => {
      let m = 0;
      for (let x = x0; x < x1; x += 2) for (let y = crust.top; y < room.floor; y += 2) m = Math.max(m, crust.at(x, y));
      return m;
    };
    expect(load(0.98)).toBeGreaterThan(load(0.1) * 5);
    expect(most(210, 260)).toBeGreaterThan(most(60, 90) * 2);
    // A glaze on every letter: there is always something to break.
    expect(crust.at(68, 177)).toBeGreaterThan(0.3);
    for (const w of WORDS) for (let x = w.left; x < w.left + w.width; x += 5) expect(crust.at(x, w.top + 2)).toBe(0);
    expect(crust.craze.count).toBeGreaterThan(20);
  });
  it("leaves the last letter's face and, heavy on the left, the first one's open", () => {
    expect(room.heavy).toBe(1);
    const near = roomFor({ ink: INK, width: 600, height: 340, words: WORDS, figure: FIGURE.map(([u, v]) => ({ x: INK.left - 40 + u * 500, y: v * 340 })), phone: false });
    expect(near.heavy).toBe(-1);
    expect(alongAt(near, 1)).toBe(INK.left);
    expect(along(near, INK.left)).toBe(1);
    const left = run(growCrust(letters, near, 1, createRng(7)));
    let [out, face] = [0, 0];
    for (let y = INK.top + 6; y < INK.top + 30; y += 2) {
      for (let x = left.left; x < INK.left - 4; x += 2) out = Math.max(out, left.at(x, y));
      for (let x = INK.left + 3; x < INK.left + INK.width * 0.09; x += 2) if (toLetters(letters, near, x, y) < -3) face = Math.max(face, left.at(x, y));
    }
    expect(out).toBeGreaterThan(8);
    expect(face).toBeLessThan(8);
  });
  it("plants a short fur in a few places, none of it into the words or the man", () => {
    const list = plantCrystals(letters, room, crust.at, createRng(8));
    expect(list.length).toBeGreaterThan(20);
    for (const c of list) {
      expect(c.length).toBeLessThanOrEqual(14.01 * room.k);
      expect(clearance(room, c.x + Math.sin(c.angle) * c.length, c.y - Math.cos(c.angle) * c.length)).toBeGreaterThan(0);
    }
  });
  it("hangs icicles that end above the words", () => {
    const list = hangIcicles(letters, room, crust.at, createRng(9));
    expect(list.length).toBeGreaterThan(2);
    for (const c of list) expect(c.y + c.most).toBeLessThanOrEqual(room.floor + 2);
  });
});

describe("the cold", () => {
  const cold = () => createCold(200, 120, (x) => (x < 100 ? -1 : 50), createRng(2));
  const pane = (c: ReturnType<typeof cold>) => c.plant(Float32Array.from({ length: c.w * c.h }, (_, i) => ((i % c.w) * CELL >= 100 ? (i % c.w) * CELL - 100 : Infinity)), [], () => 1);
  const all = { thick: 0.8, age: 60, pace: 2, ground: 80, x: 0, y: 0, r: Infinity };
  it("grows only from where ice is", () => {
    const c = cold();
    pane(c);
    expect(c.freeze(0.1, all)).toBe(false);
    c.seed(10, 60, 6);
    c.freeze(0.1, all);
    expect(c.thick(90, 60)).toBe(0);
    for (let i = 0; i < 400; i++) c.freeze(1 / 60, all);
    expect(c.thick(90, 60)).toBeCloseTo(0.8);
    expect(c.age(110, 60)).toBeGreaterThan(0);
    expect(c.age(190, 60)).toBe(0);
    expect(c.cover()).toBe(1);
  });
  it("melts under a hand and closes again from the edge of the hole", () => {
    const c = cold();
    c.seed(50, 60, 500);
    for (let i = 0; i < 200; i++) c.freeze(1 / 60, all);
    for (let i = 0; i < 120; i++) c.warm(1 / 60, 50, 60, 30, 1);
    expect(c.thick(50, 60)).toBe(0);
    expect(c.wet(50, 60)).toBeGreaterThan(0.9);
    c.freeze(1 / 60, all);
    expect(c.thick(50, 60)).toBe(0);
    for (let i = 0; i < 300; i++) c.freeze(1 / 60, all);
    expect(c.thick(50, 60)).toBeCloseTo(0.8);
  });
  it("keeps the ice under a hand from coming back", () => {
    const c = cold();
    c.seed(50, 60, 500);
    c.strip({ x0: 0, y0: 0, x1: 100, y1: 120 }, (x, y) => Math.hypot(x - 50, y - 60) < 20);
    for (let i = 0; i < 300; i++) c.freeze(1 / 60, all, { x: 50, y: 60, r: 20 });
    expect(c.data[(15 * c.w + 12) * CHANNELS]).toBe(0);
  });
});

describe("how it breaks", () => {
  it("cuts the ice into plates that do not overlap", () => {
    const b = breakFrom({ x: 100, y: 100 }, 80, 1, createRng(12));
    expect(b.shards.length).toBeGreaterThan(20);
    let twice = 0;
    for (let i = 0; i < 400; i++) {
      const [x, y] = [100 + Math.cos(i) * (i % 60), 100 + Math.sin(i) * (i % 60)];
      if (b.shards.filter((s) => within(s.corners, x, y)).length > 1) twice++;
    }
    expect(twice).toBeLessThan(24);
    expect(b.lines.every((l, i) => !i || l.far >= b.lines[i - 1].far)).toBe(true);
    const box = boxOf(b.shards[0].corners);
    expect(box.x1).toBeGreaterThan(box.x0);
  });
  it("runs a hair crack its whole way", () => {
    const l = hairCrack({ x: 0, y: 0 }, Math.PI / 2, 60, 1, createRng(1));
    expect(Math.max(...l.map((q) => q.y1))).toBeGreaterThan(35);
  });
  it("lets everything loose come to rest and go", () => {
    const d = createDebris(400, 200, [0, 400], 1, createRng(3));
    d.slab([{ x: 90, y: 50 }, { x: 110, y: 50 }, { x: 105, y: 70 }], 40, -60, 100, 4);
    d.burst(CHIP, 20, 100, 60, { spread: 100, size: 2, life: 2 });
    d.burst(DUST, 5, 100, 60, { size: 2, life: 2 });
    let t = 0;
    d.step((t += 1 / 60), 1 / 60);
    d.write(t);
    expect(d.corners()).toBeGreaterThan(0);
    for (let i = 0; i < 700; i++) d.step((t += 1 / 60), 1 / 60);
    d.write(t);
    expect([d.corners(), d.bitCount(), d.step(t, 0), d.next()]).toEqual([0, 0, 0, Infinity]);
  });
});

describe("the story", () => {
  it("takes the whole title within seconds and then sleeps", () => {
    const w = winterOf();
    const s = storyOf(w);
    expect(play(s, 0, 1.2)).toBe("creep");
    let rested = 0;
    for (let t = 1.2; t < 16; t += 1 / 60) if (s.step(t, 1 / 60) === "rest") rested++;
    expect(w.cold.cover()).toBeGreaterThan(0.95);
    expect(rested).toBeGreaterThan(120);
  });
  it("answers three blows in three ways and is whole again after each", () => {
    const w = winterOf();
    const s = storyOf(w);
    play(s, 0, 8);
    const at = { x: 120, y: 176 };
    s.blow(at);
    s.step(8.02, 1 / 60);
    expect(s.marks.snap).not.toBeNull();
    expect(s.marks.cracks.count).toBeGreaterThan(5);
    play(s, 8.02, 8.6);
    expect(s.marks.cut.length).toBeGreaterThan(0);
    expect(w.cold.thick(at.x, at.y)).toBe(0);
    play(s, 8.6, 15);
    expect(w.cold.cover()).toBeGreaterThan(0.95);
    s.blow(at);
    play(s, 15, 16);
    // All of it lets go but for a few holds, and comes back from them.
    expect(w.cold.cover()).toBeLessThan(0.45);
    // What holds on holds on to a letter; nothing hangs in the air beside them.
    for (let x = INK.left + INK.width + 12; x < INK.left + INK.width + 46; x += 4) for (let y = INK.top - 30; y < INK.top + 50; y += 4) expect(w.cold.thick(x, y)).toBeLessThan(0.3);
    play(s, 16, 23);
    expect(w.cold.cover()).toBeGreaterThan(0.95);
    const { ridges } = ferns();
    w.cold.plant(birthOf(ridges, span, w.cold.w, w.cold.h), fernRoots(letters, room, createRng(3)), () => 1);
    s.pane(span);
    const far = () => w.cold.data.reduce((n, a, i) => n + (i % CHANNELS === 2 && a > 0 ? 1 : 0), 0);
    expect(far()).toBe(0);
    s.blow(at);
    play(s, 23, 25);
    expect(far()).toBeGreaterThan(400);
    play(s, 25, 32);
    expect(far()).toBe(0);
    expect(w.cold.cover()).toBeGreaterThan(0.95);
  });
  it("melts for a hand and freezes when it leaves", () => {
    const w = winterOf();
    const s = storyOf(w);
    play(s, 0, 8);
    const at = { x: 68, y: 177 };
    play(s, 8, 11, () => s.point(at));
    expect(w.cold.thick(at.x, at.y)).toBe(0);
    s.point(null);
    play(s, 11, 17);
    expect(w.cold.thick(at.x, at.y)).toBeGreaterThan(0.5);
  });
  it("ignores a blow far from the ice", () => {
    expect(storyOf(winterOf()).blow({ x: 560, y: 330 })).toBe(false);
  });
});
