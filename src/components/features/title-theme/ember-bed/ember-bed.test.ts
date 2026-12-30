import { describe, expect, it } from "vitest";
import { BED, CREST_POINTS, bankRect, crestAt, sceneOf, type EmberScene } from "./layout";
import { EMBER_BED_DEFAULTS } from "./params";
import { blowOut, busy, crack, createPlay, gust, release, stepPlay, stroke, take, type Play } from "./play";
import { MOST_PIECES, TRAIL, stepSparks, strike, writeTraces, type Spark } from "./sparks";
import { stickAt } from "./sticks";
import { createRng } from "../kit";

/** The hero as it was measured on the page at each width. */
const HEROES = {
  1920: { width: 1920, height: 648, phone: false, ink: { left: 48, top: 357, width: 500, height: 53 }, photo: { left: 768, top: 0, width: 1152, height: 648 } },
  1440: { width: 1440, height: 540, phone: false, ink: { left: 48, top: 249, width: 500, height: 53 }, photo: { left: 480, top: 0, width: 960, height: 540 } },
  1280: { width: 1280, height: 432, phone: false, ink: { left: 48, top: 141, width: 500, height: 53 }, photo: { left: 512, top: 0, width: 768, height: 432 } },
  1024: { width: 1024, height: 461, phone: false, ink: { left: 48, top: 169, width: 500, height: 53 }, photo: { left: 205, top: 0, width: 819, height: 461 } },
  820: { width: 820, height: 708, phone: false, ink: { left: 32, top: 433, width: 500, height: 53 }, photo: { left: -351, top: 0, width: 1259, height: 708 } },
  390: { width: 390, height: 415, phone: true, ink: { left: 65, top: 187, width: 260, height: 28 }, photo: { left: 0, top: 0, width: 390, height: 219 } },
} as const;
const scene = (w: keyof typeof HEROES): EmberScene => {
  const s = sceneOf({ ...HEROES[w], rows: [] }, 1);
  if (!s) throw new Error("no scene");
  return s;
};
const play = (seed = 5) => createPlay(scene(1440), null, seed, EMBER_BED_DEFAULTS);
const run = (p: Play, seconds: number, each?: (p: Play) => void) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    stepPlay(p, 1 / 60);
    each?.(p);
  }
};

describe("layout", () => {
  it.each(Object.keys(HEROES).map(Number) as (keyof typeof HEROES)[])("at %i the fire lies on the page, clear of the letters and of his face", (w) => {
    const s = scene(w);
    const ink = HEROES[w].ink;
    expect(s.crest).toHaveLength(CREST_POINTS);
    expect(s.fire.x - BED.rx * s.s).toBeGreaterThan(0);
    expect(s.fire.x + BED.rx * s.s).toBeLessThan(s.face + 40);
    if (s.beside) expect(s.fire.x - BED.rx * s.s).toBeGreaterThan(ink.left + ink.width);
    else expect(s.fire.y + BED.ry * s.s).toBeLessThan(ink.top + 6);
    // The crest runs from left to right, and the bank reaches down behind the letters' feet.
    s.crest.forEach(([x], i) => i && expect(x).toBeGreaterThan(s.crest[i - 1][0]));
    expect(crestAt(s.crest, ink.left + 20)).toBeLessThan(ink.top + ink.height);
    expect(bankRect(s).height).toBeGreaterThan(0);
  });

  it("the bank is down before it reaches his mouth", () => {
    for (const w of [1920, 1440, 1280, 1024] as const) expect(crestAt(scene(w).crest, scene(w).face + 80)).toBeGreaterThan(HEROES[w].height);
  });

  it("says no to a hero it does not know yet", () => {
    expect(sceneOf({ ...HEROES[1440], width: 0, rows: [] }, 1)).toBeNull();
  });
});

describe("the fire", () => {
  it("fights the storm's first gust within the first seconds, by itself", () => {
    const p = play();
    let least = 9;
    run(p, 5, () => (least = Math.min(least, p.flame)));
    expect(least).toBeLessThan(0.55);
    run(p, 4);
    expect(p.flame).toBeGreaterThan(0.75);
    expect(p.goes).toBe(0);
  });

  it("never goes out when nobody comes", () => {
    const p = play(11);
    let least = 9;
    run(p, 300, () => (least = Math.min(least, p.flame)));
    expect(least).toBeGreaterThan(0.12);
    expect(p.fuel).toBeGreaterThan(0.7);
    expect(p.dark).toBe(-1);
    for (const list of [p.sparks, p.puffs, p.crumbs, p.falls, p.later]) expect(list.length).toBeLessThan(80);
  });

  it("nearly dies in a gust and comes back, sooner with a breath", () => {
    const back = (breathe: boolean) => {
      const p = play();
      p.nextGust = 1e9;
      run(p, 1);
      gust(p, 1, 1);
      run(p, 0.8);
      expect(p.flame).toBeLessThan(0.45);
      let t = 0;
      for (; t < 9 && p.flame < 0.8; t += 1 / 60) {
        if (breathe) p.breath = Math.max(p.breath, 0.7);
        stepPlay(p, 1 / 60);
      }
      return t;
    };
    expect(back(false)).toBeLessThan(6);
    expect(back(true)).toBeLessThan(back(false) * 0.7);
  });

  it("a slow hand is a breath, a fast one a gust", () => {
    const [slow, fast] = [play(), play()];
    const { x, y } = slow.scene.fire;
    for (let i = 0; i < 40; i++) stroke(slow, x, y - 30, 220, 0, 1 / 60);
    stroke(fast, x, y - 30, 2400, 0, 1 / 60);
    expect([slow.breath > 0.5, slow.gusts.length]).toEqual([true, 0]);
    expect([fast.breath, fast.gusts.length, fast.goes]).toEqual([0, 1, 1]);
    // Far away it is only weather.
    expect(stroke(play(), 20, 20, 2400, 0, 1 / 60)).toBe(false);
  });

  it("goes out the third time, stays dark for a breath and returns by itself", () => {
    const p = play();
    p.nextGust = 1e9;
    for (let i = 0; i < 3; i++) {
      expect(p.dark).toBe(-1);
      crack(p);
      if (i < 2) run(p, 2);
    }
    expect(p.dark).toBe(0);
    run(p, 1.5);
    expect(p.flame).toBeLessThan(0.05);
    // No other go while it is dark.
    crack(p);
    blowOut(p);
    expect(p.goes).toBe(0);
    let coal = 0;
    run(p, 1.6, () => (coal = Math.max(coal, p.coal.hot)));
    expect(coal).toBeGreaterThan(0.6);
    run(p, 1.6);
    expect([p.flame > 0.9, p.dark, p.stars > 0]).toEqual([true, -1, true]);
    run(p, 8);
    expect([p.stars, busy(p)]).toEqual([-1, false]);
  });

  it("the whole hero brightens at most twice in any second, however it is treated", () => {
    const p = play(3);
    const { x, y } = p.scene.fire;
    const rises: number[] = [];
    let low = p.hero;
    let armed = true;
    let peak = p.hero;
    for (let i = 0; i < 60 * 40; i++) {
      if (i % 6 === 0) stroke(p, x, y - 20, i % 12 ? 3000 : -3000, 0, 1 / 60);
      if (i % 9 === 0) crack(p);
      stepPlay(p, 1 / 60);
      if (armed) {
        low = Math.min(low, p.hero);
        if (p.hero - low > 0.1) {
          [armed, peak] = [false, p.hero];
          rises.push(i);
        }
      } else {
        peak = Math.max(peak, p.hero);
        if (peak - p.hero > 0.1) [armed, low] = [true, p.hero];
      }
    }
    for (const at of rises) expect(rises.filter((r) => r >= at && r < at + 60).length).toBeLessThanOrEqual(2);
  });
});

describe("sticks", () => {
  const dryOne = (p: Play) => p.sticks.filter((s) => s.place === "pile")[0];

  it("one from the pile burns on the fire, and the pile fills again", () => {
    const p = play();
    p.nextGust = 1e9;
    const k = dryOne(p);
    expect(stickAt(p.sticks, k.x, k.y, 6)?.place).toBe("pile");
    take(p, k, k.x, k.y);
    [p.hand.x, p.hand.y] = [p.scene.fire.x, p.scene.fire.y - 40];
    run(p, 0.6);
    const fuel = p.fuel;
    release(p);
    run(p, 6);
    expect(k.place).toBe("fire");
    expect(p.fuel).toBeGreaterThan(fuel);
    run(p, 6);
    expect(p.sticks.filter((s) => s.place === "pile")).toHaveLength(3);
    expect(p.sticks.filter((s) => s.place === "fire")).toHaveLength(5);
  });

  it("let go elsewhere, it goes back", () => {
    const p = play();
    const k = dryOne(p);
    take(p, k, k.x, k.y);
    [p.hand.x, p.hand.y] = [1300, 100];
    run(p, 0.8);
    release(p);
    expect(k.place).toBe("pile");
  });
});

describe("traces", () => {
  it("thin out to their own end, also when they are young", () => {
    const list: Spark[] = [];
    strike(list, 100, 100, 0, -300, 2, 1, createRng(1));
    for (let i = 0; i < 9; i++) stepSparks(list, 0, 1, i / 60, 1 / 60);
    const out = new Float32Array(MOST_PIECES * 8);
    const n = writeTraces(list, 0, out);
    expect(n).toBeGreaterThan(1);
    expect(n).toBeLessThan(TRAIL);
    expect(out[(n - 1) * 8 + 6]).toBeLessThan(out[7] * 0.2);
  });

  it("never write past their list", () => {
    const list: Spark[] = [];
    for (let i = 0; i < 400; i++) strike(list, 100, 100, 0, -300, 3, 1, createRng(i));
    for (let i = 0; i < 90; i++) stepSparks(list, 0, 1, i / 60, 1 / 60);
    expect(writeTraces(list, 0, new Float32Array(MOST_PIECES * 8))).toBeLessThanOrEqual(MOST_PIECES);
  });
});
