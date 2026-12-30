import { describe, expect, it } from "vitest";
import { bodyBox, FACE, seat, SIZE, wayRound, type Hero } from "./layout";
import { COUNT, goalOf, lettersOf, stepLetters } from "./letters";
import { busy, call, letGo, newPlay, point, REST_ANGLE, step, strike, type Play } from "./play";
import { SPOON } from "./shapes";
import { spoonModel } from "./spoon-pose";
import { CAMERA, multiply } from "./view";
import { manAt, windowAt } from "./window";

const DT = 1 / 60;
const hero = (over: Partial<Hero> = {}): Hero => ({
  width: 1440,
  height: 540,
  phone: false,
  aside: false,
  picture: { left: 480, top: 0, width: 960, height: 540 },
  words: [
    { left: 48, top: 145, width: 470, height: 180 },
    { left: 48, top: 355, width: 436, height: 25 },
  ],
  ...over,
});
/** Runs the game; `hand` says where the hand is at each moment (null = nobody). Returns true if the flash went off. */
const run = (p: Play, seconds: number, hand?: (t: number) => number | null): boolean => {
  let flashed = false;
  for (let t = 0; t < seconds; t += DT) {
    const at = hand?.(t);
    if (at === null) letGo(p);
    else if (at !== undefined) point(p, at);
    flashed = step(p, DT) || flashed;
  }
  return flashed;
};
const stir = (t: number) => REST_ANGLE + t * 8;

describe("stirring", () => {
  it("sinks him with every turn and lets him rise when the hand stops", () => {
    const p = newPlay();
    run(p, 1, stir);
    const early = p.depth;
    run(p, 3, (t) => stir(t + 1));
    expect(early).toBeGreaterThan(0.02);
    expect(p.depth).toBeGreaterThan(0.85);
    run(p, 5, () => null);
    expect(p.depth).toBe(0);
    expect(busy(p)).toBe(false);
  });
  it("goes either way round", () => {
    const p = newPlay();
    run(p, 3, (t) => REST_ANGLE - t * 8);
    expect(p.depth).toBeGreaterThan(0.5);
    expect(p.wind).toBeLessThan(0);
  });
  it("does nothing for a hand that only rests on the cup", () => {
    const p = newPlay();
    run(p, 2, () => REST_ANGLE + 0.3);
    expect(p.depth).toBeLessThan(0.05);
  });
  it("takes the short way to the hand", () => {
    const p = newPlay();
    point(p, REST_ANGLE + Math.PI * 2 - 0.2);
    expect(p.hand).toBeCloseTo(REST_ANGLE - 0.2);
  });
});

describe("the tap", () => {
  it("goes all the way down and comes back by itself; the second time a flash ends it", () => {
    const p = newPlay();
    expect(strike(p)).toBe(true);
    expect(strike(p)).toBe(false);
    let deepest = 0;
    for (let t = 0; t < 7; t += DT) {
      expect(step(p, DT)).toBe(false);
      deepest = Math.max(deepest, p.depth);
    }
    expect(deepest).toBeGreaterThan(0.93);
    expect(p.depth).toBe(0);
    strike(p);
    expect(run(p, 5)).toBe(true);
    expect(p.depth).toBe(0);
  });
  it("survives a long pause between two frames", () => {
    const p = newPlay();
    strike(p);
    for (let i = 0; i < 80; i++) step(p, 0.1);
    expect(Number.isFinite(p.angle) && Number.isFinite(p.depth)).toBe(true);
    expect(p.depth).toBe(0);
  });
});

describe("the invitation", () => {
  it("scrapes the spoon to the other side, gives way only a little, and never while somebody plays", () => {
    const p = newPlay();
    expect(call(p, 1)).toBe(true);
    let most = 0;
    for (let t = 0; t < 6; t += DT) {
      step(p, DT);
      most = Math.max(most, p.depth);
    }
    expect(Math.abs(p.angle - REST_ANGLE)).toBeGreaterThan(0.8);
    expect(most).toBeGreaterThan(0.02);
    expect(most).toBeLessThan(0.12);
    strike(p);
    expect(call(p, 1)).toBe(false);
  });
});

describe("the letters", () => {
  it("leave the title, stay on the hero, and settle exactly where they were", () => {
    const h = hero();
    const list = lettersOf(h.words[0]);
    expect(list).toHaveLength(COUNT);
    for (let t = 0; t < 4; t += DT) stepLetters(list, DT, 1, -1, t, h);
    list.forEach((l, i) => expect(Math.hypot(l.at[0] - l.home[0], l.at[1] - l.home[1]), `letter ${i}`).toBeGreaterThan(20));
    let moving = true;
    for (let t = 0; t < 4 && moving; t += DT) moving = stepLetters(list, DT, 0, -1, t, h);
    expect(moving).toBe(false);
    for (const l of list) expect(l.at).toEqual([...l.home, 0, 0, 0, 0]);
  });
  it("do not stir at depth 0", () => {
    const h = hero();
    lettersOf(h.words[0]).forEach((l, i) => {
      const [x, y, z] = goalOf(l, i, 0, 5, h);
      expect(Math.hypot(x - l.home[0], y - l.home[1], z)).toBe(0);
    });
  });
});

describe("the picture", () => {
  it("lies exactly on the page's own at depth 0 and shrinks all the way down", () => {
    const h = hero();
    const top = windowAt(0, 3, 0, h.picture, h);
    expect(top.scale).toBeCloseTo(1);
    expect(top.x).toBeCloseTo(960);
    expect(top.y).toBeCloseTo(270);
    let last = 2;
    for (let d = 0; d <= 1; d += 0.1) {
      const { scale } = windowAt(d, 3, 0, h.picture, h);
      expect(scale).toBeLessThan(last);
      last = scale;
    }
    expect(last * h.picture.width).toBeLessThan(180);
  });
  it("shows the falling man only in the dark", () => {
    expect(manAt(0.3, 1, hero()).shown).toBe(0);
    expect(manAt(1, 1, hero()).shown).toBe(1);
  });
});

describe("the spoon", () => {
  const still = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  it("never leaves the cup's canvas, leaning or held, all the way round", () => {
    for (let angle = 0; angle < 6.3; angle += 0.1)
      for (const held of [0, 0.5, 1])
        for (const speed of [-19, 0, 19]) {
          const m = multiply(CAMERA, spoonModel({ angle, speed, cocked: 0, held }, still).model);
          const [x, y, w] = [0, 1, 3].map((r) => m[r] * SPOON.length + m[12 + r]);
          expect(Math.max(Math.abs(x / w), Math.abs(y / w)), `angle ${angle.toFixed(1)}, held ${held}`).toBeLessThan(0.98);
        }
  });
  it("dips into the tea, inside the cup", () => {
    for (let angle = 0; angle < 6.3; angle += 0.1) for (const held of [0, 1]) expect(Math.hypot(...spoonModel({ angle, speed: 9, cocked: 0, held }, still).dip)).toBeLessThan(0.95);
  });
});

describe("the seat", () => {
  it("keeps the cup clear of the words and of his face", () => {
    const h = hero();
    const s = seat(h);
    expect(s).not.toBeNull();
    if (!s) return;
    const b = bodyBox(s);
    expect(b.left).toBeGreaterThan(518);
    expect(b.left + b.width).toBeLessThan(h.picture.left + h.picture.width * FACE.left);
    expect(b.top + b.height).toBeLessThan(h.height);
    expect(b.height / h.height).toBeGreaterThan(0.2);
  });
  it("stands nowhere when there is no room", () => {
    expect(seat(hero({ words: [{ left: 0, top: 0, width: 1440, height: 540 }] }))).toBeNull();
  });
  it("reads the hand's way round the rim, not in its middle", () => {
    const s = { x: 700, y: 480, r: 90 };
    const rim = s.y - 1.24 * s.r;
    expect(wayRound(s, { x: 790, y: rim })?.angle).toBeCloseTo(0);
    expect(wayRound(s, { x: 700, y: rim + 56 })?.angle).toBeCloseTo(Math.PI / 2);
    expect(wayRound(s, { x: 702, y: rim })).toBeNull();
  });
  it("knows the still by its size", () => expect(SIZE.width / SIZE.height).toBeCloseTo(16 / 9));
});
