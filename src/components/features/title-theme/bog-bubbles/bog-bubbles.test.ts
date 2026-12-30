import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { newBubble, stepBubble, tear } from "./bubbles";
import { bogOf, inside, project, roomAt, spotAt, SUNK, type Bog } from "./layout";
import { Mud } from "./mud";
import { parseBogBubblesParams } from "./params";
import { Play } from "./play";

const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });
/** The hero as measured in a browser: size, picture, logo, tagline, ratings, watch row. */
const PAGES: Record<string, Parameters<typeof bogOf>[0]> = Object.fromEntries(
  (
    [
      ["1920", 1920, 648, rect(768, 0, 1152, 648), rect(48, 267, 500, 143), [rect(48, 442, 576, 46), rect(48, 530, 314, 32), rect(48, 574, 281, 42)]],
      ["1440", 1440, 540, rect(480, 0, 960, 540), rect(48, 159, 500, 143), [rect(48, 334, 576, 46), rect(48, 422, 314, 32), rect(48, 466, 281, 42)]],
      ["1280", 1280, 432, rect(512, 0, 768, 432), rect(48, 51, 500, 143), [rect(48, 226, 576, 46), rect(48, 314, 314, 32), rect(48, 358, 281, 42)]],
      ["1024", 1024, 461, rect(205, 0, 819, 461), rect(48, 79, 500, 143), [rect(48, 254, 576, 46), rect(48, 343, 314, 32), rect(48, 387, 281, 42)]],
      ["820", 820, 708, rect(0, 0, 1259, 708), rect(32, 343, 500, 143), [rect(32, 510, 576, 46), rect(32, 598, 314, 32), rect(32, 642, 281, 42)]],
      ["768", 768, 614, rect(0, 0, 1092, 614), rect(32, 249, 500, 143), [rect(32, 416, 576, 46), rect(32, 504, 314, 32), rect(32, 548, 281, 42)]],
      ["390", 390, 462, rect(0, 0, 390, 219), rect(65, 187, 260, 74), [rect(16, 274, 358, 39), rect(38, 348, 314, 32), rect(54, 388, 281, 42)]],
    ] as const
  ).map(([name, width, height, photo, logo, rows]) => [name, { width, height, photo, logo, rows: [...rows], phone: name === "390" }]),
);
/** The five letters of the logo. */
const BOXES = [[0, 153, 143], [133, 240, 82], [244, 338, 82], [326, 404, 86], [402, 499, 82]].map(([left, right, height]) => ({ left, right, height, bottom: 0 }));
const TOPS = BOXES.map((b) => new Float32Array(b.right - b.left).fill(b.height));
const start = (bog: Bog, seed = 5) => new Play(bog, BOXES, TOPS, { size: 1, every: 4.8, sink: 17 }, createRng(seed));
const run = (p: Play, seconds: number, each?: () => void) => {
  for (let i = 0; i < seconds * 60; i++) {
    p.step(1 / 60, null);
    each?.();
  }
};
/** How much of a letter is under the mud, as a share of its height. */
const under = (p: Play) => Math.max(...p.letters.map((l) => (SUNK + Math.min(0, p.mud.at(l.x, 3)) - l.lift.x) / l.box.height));

describe("the bog on the page", () => {
  for (const [name, page] of Object.entries(PAGES)) {
    const bog = bogOf(page);
    it(`${name}: every vent lies in the mud, with room to breathe`, () => {
      expect(bog.vents.length).toBeGreaterThan(8);
      for (const v of bog.vents) {
        const p = project(bog.cam, v.x, 0, v.z);
        expect(inside(bog.shore, p.x, p.y)).toBe(true);
        expect(roomAt(bog, v.x, v.z)).toBeGreaterThan(4);
      }
    });
    // On an upright tablet the title itself reaches his arm; there the still's own light parts keep in front of the mud.
    it.skipIf(bog.kind === "phone" || bog.kind === "upright")(`${name}: the mud keeps off him`, () => {
      for (let y = bog.foot - 40; y < bog.foot + 130; y += 10) expect(inside(bog.shore, bog.him + 60, y)).toBe(false);
      expect(spotAt(bog, bog.him + 90, bog.foot - 60)).toBeNull();
    });
    it(`${name}: a press under the title lands on the mud`, () => {
      expect(spotAt(bog, bog.logo.left + 60, bog.foot + 26)).not.toBeNull();
    });
    it(`${name}: three domes or more have a seat, one of them close to the letters, none over a line of text`, () => {
      expect(bog.seats.length).toBeGreaterThanOrEqual(3);
      const seats = bog.seats.map((s) => ({ ...s, p: project(bog.cam, s.x, 0, s.z) }));
      expect(seats.some((s) => Math.abs(s.p.y - bog.foot) < 66 && s.room > (bog.kind === "upright" ? 10 : 20))).toBe(true);
      for (const { room, p } of seats) {
        const [half, top] = [room * p.w, p.y - room * p.w * 0.9];
        for (const r of bog.rows) expect(p.x + half < r.left || p.x - half > r.left + r.width || p.y < r.top || top > r.top + r.height).toBe(true);
      }
    });
    it(`${name}: both dragonflies sit on the title, away from his sleeve`, () => {
      const p = start(bog);
      expect(p.flies).toHaveLength(2);
      expect(p.flies[0].perch).not.toBe(p.flies[1].perch);
      if (bog.kind !== "phone") for (const f of p.flies) expect(p.seatOf(f.perch).x).toBeLessThan(bog.him - 60);
    });
  }
});

describe("the mud", () => {
  it("takes a push, closes and comes to rest", () => {
    const mud = new Mud(-200, -100, 400, 300);
    mud.push(0, 0, 30, -200);
    mud.step(1 / 60);
    for (let i = 0; i < 12; i++) mud.step(1 / 60);
    expect(mud.at(0, 0)).toBeLessThan(-3);
    let t = 0;
    while (mud.stir > 0 && t < 20) {
      mud.step(1 / 60);
      t += 1 / 60;
    }
    expect(t).toBeGreaterThan(0.6);
    expect(t).toBeLessThan(9);
    expect(mud.at(0, 0)).toBe(0);
  });
});

describe("a bubble", () => {
  it("swells, thins, asks to burst once ripe, and is gone soon after", () => {
    const b = newBubble(createRng(1), { x: 0, z: 0, most: 40 });
    let t = 0;
    while (!stepBubble(b, 1 / 60, null) && t < 10) t += 1 / 60;
    expect(t).toBeGreaterThan(0.8);
    expect(t).toBeLessThan(6);
    expect(b.r).toBeCloseTo(40, 0);
    expect(b.thin).toBeGreaterThan(0.8);
    tear(b);
    for (let i = 0; i < 40; i++) stepBubble(b, 1 / 60, null);
    expect(b.gone).toBe(true);
  });
  it("gets bigger the longer it is held", () => {
    const held = (s: number) => {
      const b = newBubble(createRng(1), { x: 0, z: 0, most: 80, held: true });
      for (let i = 0; i < s * 60; i++) stepBubble(b, 1 / 60, null);
      return b.r;
    };
    expect(held(0.4)).toBeLessThan(held(1.2));
    expect(held(1.2)).toBeLessThan(held(3));
    expect(held(3)).toBeLessThanOrEqual(80);
  });
});

describe("the play", () => {
  const bog = bogOf(PAGES["1440"]);
  it("does things by itself, sinks no letter by more than a fifth, and rests in between", () => {
    const p = start(bog);
    let [bubbles, still, most] = [0, 0, 0];
    let had = 0;
    run(p, 60, () => {
      if (p.bubbles.length > had) bubbles++;
      had = p.bubbles.length;
      if (!p.lively && !p.creeping) still++;
      most = Math.max(most, under(p));
    });
    expect(bubbles).toBeGreaterThan(10);
    expect(still).toBeGreaterThan(60);
    expect(most).toBeLessThan(0.2);
    expect(most).toBeGreaterThan(0.12);
  });
  it("always has two domes up or more, lets one go after the other, and lies still in between", () => {
    const p = start(bog);
    let [least, calm] = [9, 0];
    run(p, 60, () => {
      least = Math.min(least, p.bubbles.filter((b) => b.torn < 0 && b.h > 6).length);
      if (!p.lively && !p.creeping) calm++;
    });
    expect(least).toBeGreaterThanOrEqual(2);
    expect(calm / 3600).toBeGreaterThan(0.12);
  });
  it("a press on a standing dome takes that dome: it grows on, and bursts when it is let go", () => {
    const p = start(bog);
    p.hush();
    run(p, 1);
    const b = p.bubbles.reduce((m, o) => (o.r > m.r ? o : m));
    const [n, r, at] = [p.bubbles.length, b.r, project(bog.cam, b.x, b.h * 0.5, b.z)];
    p.press(at.x, at.y);
    expect(p.bubbles).toHaveLength(n);
    run(p, 0.6);
    expect(b.r).toBeGreaterThanOrEqual(r * 0.98);
    p.release();
    run(p, 1);
    expect(b.torn >= 0 || b.gone).toBe(true);
  });
  it("counts the goes: a burst, an answer under every letter, then one dome that lifts the whole title", () => {
    const p = start(bog);
    p.hush();
    run(p, 1);
    const go = () => {
      expect(p.press(bog.logo.left + 440, bog.foot + 90)).toBe(true);
      run(p, 0.4);
      p.release();
    };
    go();
    let most = 0;
    run(p, 4, () => (most = Math.max(most, ...p.letters.map((l) => l.lift.x))));
    expect(most).toBeLessThan(12);
    go();
    const hopped = new Set<number>();
    run(p, 5, () => p.letters.forEach((l, i) => l.lift.x > 10 && hopped.add(i)));
    expect(hopped.size).toBe(5);
    go();
    let lifted = 0;
    run(p, 5, () => (lifted = Math.max(lifted, Math.min(...p.letters.map((l) => l.lift.x)))));
    expect(lifted).toBeGreaterThan(24);
    run(p, 3.2);
    expect(p.splats).toHaveLength(0);
    p.letters.forEach((l) => {
      expect(Math.abs(l.lift.x)).toBeLessThan(3);
      expect(Math.abs(l.turn.x)).toBeLessThan(0.03);
    });
  });
  it("lets a letter be pulled out on strings; it plops back into its place", () => {
    const p = start(bog);
    p.hush();
    run(p, 1);
    const l = p.letters[1];
    const [x, y] = [bog.cam.cx + l.x, bog.foot - 40];
    expect(p.letterAt(x, y)).toBe(l);
    p.press(x, y);
    p.drag(x + 6, y - 20);
    expect(p.strands.length).toBeGreaterThan(4);
    p.drag(x + 20, y - 110);
    run(p, 2);
    expect(l.lift.x).toBeGreaterThan(80);
    expect(p.strands).toHaveLength(0);
    p.release();
    run(p, 3);
    expect(Math.abs(l.lift.x)).toBeLessThan(2);
    expect(Math.abs(l.side.x)).toBeLessThan(1);
  });
  it("no drop flies over to him", () => {
    const p = start(bog);
    p.hush();
    p.breathe();
    run(p, 7, () => p.drops.forEach((d) => expect(project(bog.cam, d.x, d.h, d.z).x).toBeLessThan(bog.him)));
  });
  it("comes to rest after everything", () => {
    const p = start(bogOf(PAGES["390"]));
    p.hush();
    p.breathe();
    run(p, 16);
    expect(p.lively).toBe(false);
    expect(p.creeping).toBe(false);
  });
});

describe("the look's settings", () => {
  it("fall back and stay in range", () => {
    expect(parseBogBubblesParams(undefined).size).toBe(1);
    expect(parseBogBubblesParams({ size: 9 }).size).toBeLessThanOrEqual(1.4);
  });
});
