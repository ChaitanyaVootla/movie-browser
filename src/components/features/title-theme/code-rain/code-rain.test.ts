import { describe, expect, it } from "vitest";
import { rippleAt } from "./draw";
import {
  HOLD,
  NAV_HOLD,
  buildMask,
  columnWeights,
  exclusionStrength,
  holdStrength,
  parseFocal,
  strengthAt,
  xStrength,
  yStrength,
  type FieldSpec,
} from "./field";
import { levelFor, rampColor } from "./glyphs";
import { CODE_RAIN_DEFAULTS, parseCodeRainParams } from "./params";
import {
  DEJA_VU_CELLS,
  DEJA_VU_FREEZE_MS,
  NEAR_TUNING,
  bubbleGlow,
  bubbleRate,
  columnFree,
  createLayer,
  dejaVu,
  mutate,
  pickGlyph,
  rippleArrival,
  rippleRadius,
  rng,
  spawnStream,
  stepStream,
  streamDone,
  tailBrightness,
  type GlyphSet,
} from "./rain";
import { exclusionsFor, isPinnedStill, lensesFor } from "./still";

const SET: GlyphSet = { kana: 56, digits: 10, symbols: 10 };

describe("parseCodeRainParams", () => {
  it("uses the defaults when nothing is authored", () => {
    expect(parseCodeRainParams(undefined)).toEqual(CODE_RAIN_DEFAULTS);
    expect(parseCodeRainParams({})).toEqual(CODE_RAIN_DEFAULTS);
  });
  it("takes valid values, numeric strings and on/off included", () => {
    expect(parseCodeRainParams({ density: "1.3", speed: 0.8, full: 0.3, reach: 0.5, reflection: "off" })).toEqual({
      density: 1.3,
      speed: 0.8,
      full: 0.3,
      reach: 0.5,
      reflection: false,
    });
    expect(parseCodeRainParams({ reflection: 0 }).reflection).toBe(false);
    expect(parseCodeRainParams({ reflection: "on" }).reflection).toBe(true);
  });
  it("clamps, keeps reach past full, and falls back on junk without throwing", () => {
    const p = parseCodeRainParams({ density: 9, speed: -1, full: 0.45, reach: 0.2 });
    expect(p.density).toBe(1.6);
    expect(p.speed).toBe(0.5);
    expect(p.reach).toBeGreaterThanOrEqual(p.full + 0.08);
    expect(parseCodeRainParams({ density: NaN, speed: "abc", reflection: "maybe" })).toEqual(CODE_RAIN_DEFAULTS);
  });
});

describe("field", () => {
  const desk: FieldSpec = { width: 1440, height: 540, phone: false, full: 0.26, reach: 0.46, holds: [], exclusions: [] };

  it("is full on the left, fades by `reach`, and is empty past it (never on the face side)", () => {
    expect(xStrength(100, desk)).toBe(1);
    expect(xStrength(0.26 * 1440, desk)).toBe(1);
    const mid = xStrength(0.36 * 1440, desk);
    expect(mid).toBeGreaterThan(0.2);
    expect(mid).toBeLessThan(0.8);
    expect(xStrength(0.46 * 1440, desk)).toBe(0);
    expect(xStrength(0.76 * 1440, desk)).toBe(0);
  });
  it("holds the navbar band and dissolves over the bottom 18%", () => {
    expect(yStrength(20, desk)).toBeCloseTo(NAV_HOLD, 5);
    expect(yStrength(200, desk)).toBe(1);
    expect(yStrength(540 * 0.82, desk)).toBe(1);
    expect(yStrength(540 * 0.91, desk)).toBeLessThan(0.6);
    expect(yStrength(540, desk)).toBe(0);
  });
  it("holds the rain to 45% behind the logo and text, softly", () => {
    const logo = { left: 48, top: 240, width: 500, height: 100 };
    expect(holdStrength(300, 290, [logo])).toBeCloseTo(HOLD, 5);
    expect(holdStrength(300, 240 - 24 - 40, [logo])).toBe(1);
    const edge = holdStrength(300, 240 - 24 - 10, [logo]);
    expect(edge).toBeGreaterThan(HOLD);
    expect(edge).toBeLessThan(1);
  });
  it("puts nothing inside an exclusion", () => {
    const e = { cx: 1000, cy: 150, rx: 160, ry: 200 };
    expect(exclusionStrength(1000, 150, [e])).toBe(0);
    expect(exclusionStrength(1159, 150, [e])).toBe(0);
    expect(exclusionStrength(1300, 150, [e])).toBe(1);
  });
  it("masks a grid column-major and weights columns by it", () => {
    const spec = { ...desk, width: 160, height: 92 };
    const mask = buildMask(10, 5, 16, 18.4, { ...spec, full: 0.5, reach: 0.7 });
    expect(mask.length).toBe(50);
    expect(mask[0 * 5 + 2]).toBeCloseTo(strengthAt(8, 2.5 * 18.4, { ...spec, full: 0.5, reach: 0.7 }), 5);
    const w = columnWeights(mask, 10, 5);
    expect(w[0]).toBeGreaterThan(0.5);
    expect(w[9]).toBe(0);
  });
  it("reads the hero's focal from object-position", () => {
    expect(parseFocal("64% 28%")).toEqual({ x: 0.64, y: 0.28 });
    expect(parseFocal("center")).toBeNull();
    expect(parseFocal("")).toBeNull();
  });
});

describe("still", () => {
  const image = { left: 480, top: 0, width: 960, height: 540 };
  it("knows the pinned still by its TMDB path", () => {
    expect(isPinnedStill("https://image.themoviebrowser.com/x/5L0RxqIZQivZPxAcM9Yssd9lKqn.jpg")).toBe(true);
    expect(isPinnedStill("/8K9qHeM6G6QjQN0C5XKFGvK5lzM.jpg")).toBe(false);
    expect(isPinnedStill(undefined)).toBe(false);
  });
  it("excludes the face around the focal point, and the hands on the pinned still", () => {
    const ex = exclusionsFor(image, { x: 0.64, y: 0.28 }, true);
    expect(ex.length).toBe(3);
    // His shades (measured at 0.60 / 0.68 of the picture, y 0.22) are fully excluded.
    for (const fx of [0.5975, 0.6775]) {
      expect(exclusionStrength(480 + fx * 960, 0.225 * 540, ex)).toBe(0);
    }
    expect(exclusionsFor(image, null, false)).toEqual([]);
    expect(exclusionsFor(null, { x: 0.5, y: 0.5 }, true)).toEqual([]);
  });
  it("places the lenses only on an uncropped picture", () => {
    expect(lensesFor(image, 3840, 2160).length).toBe(2);
    expect(lensesFor({ ...image, width: 1200 }, 3840, 2160)).toEqual([]);
    expect(lensesFor(image, 0, 0)).toEqual([]);
  });
});

describe("rain", () => {
  it("picks glyphs in range, mostly katakana", () => {
    const random = rng(1);
    let kana = 0;
    for (let i = 0; i < 2000; i++) {
      const g = pickGlyph(random, 56, 10, 10);
      expect(g).toBeGreaterThanOrEqual(0);
      expect(g).toBeLessThan(76);
      if (g < 56) kana += 1;
    }
    expect(kana / 2000).toBeGreaterThan(0.6);
    expect(kana / 2000).toBeLessThan(0.8);
    // No katakana face: digits and symbols only.
    for (let i = 0; i < 200; i++) expect(pickGlyph(random, 0, 10, 10)).toBeLessThan(20);
  });

  it("steps one whole cell per tick and writes a new glyph there", () => {
    const random = rng(7);
    const layer = createLayer(4, 30, SET, random);
    const s = spawnStream(layer, 1, NEAR_TUNING, random, { fromTop: true });
    s.head = 5;
    s.tick = 100;
    s.acc = 0;
    expect(stepStream(layer, s, 60, 1, 0, SET, random)).toBe(0);
    expect(s.head).toBe(5);
    expect(stepStream(layer, s, 60, 1, 0, SET, random)).toBe(1);
    expect(s.head).toBe(6);
    // Slowed to 20% (bullet time): five times the time per cell.
    s.rate = 0.2;
    s.acc = 0;
    expect(stepStream(layer, s, 400, 1, 0, SET, random)).toBe(0);
    expect(stepStream(layer, s, 100, 1, 0, SET, random)).toBe(1);
  });

  it("ticks between 45 and 140 ms with tails of 8 to 28", () => {
    const random = rng(3);
    const layer = createLayer(40, 30, SET, random);
    for (let i = 0; i < 300; i++) {
      const s = spawnStream(layer, i % 40, NEAR_TUNING, random);
      expect(s.tick).toBeGreaterThanOrEqual(45);
      expect(s.tick).toBeLessThanOrEqual(140);
      expect(s.tail).toBeGreaterThanOrEqual(8);
      expect(s.tail).toBeLessThanOrEqual(28);
      expect(s.end).toBeLessThanOrEqual(29);
    }
    const bright = layer.streams.filter((s) => s.bright).length / layer.streams.length;
    expect(bright).toBeGreaterThan(0.03);
    expect(bright).toBeLessThan(0.16);
  });

  it("falls off as a curve: bright for three glyphs, then fast", () => {
    expect(tailBrightness(0, 20, false)).toBe(1);
    expect(tailBrightness(1, 20, false)).toBeGreaterThan(0.8);
    expect(tailBrightness(3, 20, false)).toBeGreaterThan(0.7);
    expect(tailBrightness(10, 20, false)).toBeLessThan(tailBrightness(3, 20, false) * 0.7);
    expect(tailBrightness(21, 20, false)).toBe(0);
    expect(tailBrightness(4, 20, true)).toBeGreaterThanOrEqual(0.85);
  });

  it("finishes once the tail has passed the last row, and frees the column", () => {
    const random = rng(5);
    const layer = createLayer(2, 10, SET, random);
    const s = spawnStream(layer, 0, NEAR_TUNING, random, { fromTop: true });
    s.head = 2;
    expect(columnFree(layer, 0)).toBe(false);
    expect(columnFree(layer, 1)).toBe(true);
    s.head = s.end + s.tail + 2;
    expect(streamDone(s)).toBe(true);
    expect(streamDone(s, 1.5)).toBe(s.head - s.tail * 1.5 > s.end + 1);
  });

  it("mutates lit glyphs at about 2% a frame, never during a déjà vu", () => {
    const random = rng(9);
    const layer = createLayer(1, 60, SET, random);
    const s = spawnStream(layer, 0, NEAR_TUNING, random, { fromTop: true });
    s.head = 40;
    s.tail = 28;
    s.end = 59;
    let changed = 0;
    for (let i = 0; i < 200; i++) changed += mutate(layer, 1000 / 60, 0, SET, random);
    // 27 lit cells x 200 frames x ~2% (some draws pick the same glyph again).
    expect(changed / (27 * 200)).toBeGreaterThan(0.012);
    expect(changed / (27 * 200)).toBeLessThan(0.03);
    dejaVu(layer, s, 1000);
    const before = layer.glyphs.slice();
    for (let i = 0; i < 20; i++) mutate(layer, 1000 / 60, 1100, SET, random);
    expect(layer.glyphs).toEqual(before);
  });

  it("déjà vu: freezes, then repeats its last six cells exactly", () => {
    const random = rng(11);
    const layer = createLayer(1, 40, SET, random);
    const s = spawnStream(layer, 0, NEAR_TUNING, random, { fromTop: true });
    s.head = 20;
    s.end = 39;
    s.tick = 50;
    const before = layer.glyphs.slice();
    dejaVu(layer, s, 0);
    expect(s.head).toBe(20 - DEJA_VU_CELLS);
    expect(stepStream(layer, s, 100, 1, DEJA_VU_FREEZE_MS - 1, SET, random)).toBe(0);
    for (let t = DEJA_VU_FREEZE_MS; s.head < 20; t += 50) stepStream(layer, s, 50, 1, t, SET, random);
    expect(Array.from(layer.glyphs.slice(14, 21))).toEqual(Array.from(before.slice(14, 21)));
    // After the replay it writes fresh glyphs again.
    stepStream(layer, s, 50, 1, 2000, SET, random);
    expect(s.replay).toBe(0);
  });

  it("bullet time: 20% within 140px, normal past 220px, smooth between", () => {
    expect(bubbleRate(0)).toBe(0.2);
    expect(bubbleRate(140)).toBe(0.2);
    expect(bubbleRate(220)).toBe(1);
    const mid = bubbleRate(180);
    expect(mid).toBeGreaterThan(0.2);
    expect(mid).toBeLessThan(1);
    expect(bubbleGlow(100)).toBe(1);
    expect(bubbleGlow(300)).toBe(0);
  });

  it("ripple: 0 to 320px in 700ms, ease-out; arrival inverts radius", () => {
    expect(rippleRadius(0)).toBe(0);
    expect(rippleRadius(700)).toBeCloseTo(320, 5);
    expect(rippleRadius(350)).toBeGreaterThan(160);
    for (const d of [10, 100, 250, 319]) expect(rippleRadius(rippleArrival(d))).toBeCloseTo(d, 3);
    expect(rippleArrival(400)).toBe(Infinity);
    // A cell flashes and jolts sideways (away from the click) as the ring crosses it, then settles.
    const r = { x: 0, y: 0, age: rippleArrival(100) + 10 };
    const [shift, flash] = rippleAt(r, 100, 0);
    expect(shift).toBeGreaterThan(0);
    expect(shift).toBeLessThanOrEqual(4);
    expect(flash).toBeGreaterThan(0);
    expect(rippleAt({ ...r, age: rippleArrival(100) + 500 }, 100, 0)).toEqual([0, 0]);
    expect(rippleAt(r, -100, 0)[0]).toBeLessThan(0);
  });
});

describe("glyph colours", () => {
  it("ramps from white-hot to phosphor green to near black", () => {
    expect(rampColor(1)).toEqual([0xe8, 0xff, 0xe8]);
    expect(rampColor(0.76)).toEqual([0x5d, 0xff, 0x7f]);
    expect(rampColor(0.05)).toEqual([0x0b, 0x3d, 0x1a]);
    expect(levelFor(1, 10)).toBe(0);
    expect(levelFor(0.1, 10)).toBe(9);
    expect(levelFor(0, 10)).toBe(9);
  });
});
