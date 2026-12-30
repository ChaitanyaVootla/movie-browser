import { describe, expect, it } from "vitest";
import { defaultsOf, int, num, parseNumbers } from "./params";
import { createRng, pick } from "./rng";
import { circleHitsRect, clearOf, containLeft, imagePoint, parseFocal, smoothstep, unionRect } from "./geometry";
import { isTapClick, pointerAtRest, scrollFade, trackPointer } from "./input";
import { canvasSize } from "./canvas";
import { firstInkLine, letterTops, perchPoints } from "./logo-pixels";
import { frameBudgetMs, stepSeconds, tooSoon } from "./loop";

describe("params", () => {
  it("clamps, parses strings, falls back on junk", () => {
    expect(num(5, 1, 0, 2)).toBe(2);
    expect(num("0.5", 1, 0, 2)).toBe(0.5);
    expect(num(" ", 1, 0, 2)).toBe(1);
    expect(num("abc", 1, 0, 2)).toBe(1);
    expect(num(Infinity, 1, 0, 2)).toBe(1);
    expect(num(undefined, 1, 0, 2)).toBe(1);
    expect(num(true, 1, 0, 2)).toBe(1);
    expect(int("2.6", 1, 0, 10)).toBe(3);
  });

  it("a spec gives defaults and a parser", () => {
    const spec = { size: { default: 1, min: 0.5, max: 2 }, count: { default: 4, min: 1, max: 9, int: true } } as const;
    expect(defaultsOf(spec)).toEqual({ size: 1, count: 4 });
    expect(parseNumbers(spec, undefined)).toEqual({ size: 1, count: 4 });
    expect(parseNumbers(spec, { size: "9", count: 3.4, other: 1 })).toEqual({ size: 2, count: 3 });
  });
});

describe("rng", () => {
  it("is reproducible and in [0, 1)", () => {
    const a = createRng(42);
    const b = createRng(42);
    const xs = Array.from({ length: 200 }, () => a());
    expect(xs).toEqual(Array.from({ length: 200 }, () => b()));
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(createRng(43)()).not.toBe(createRng(42)());
    expect(["a", "b", "c"]).toContain(pick(createRng(1), ["a", "b", "c"]));
  });

  it("matches the sequence the live props were tuned with", () => {
    // feather/physics.ts and compass/needle.ts used this exact mulberry32 before the kit.
    expect(createRng(0x5eed)().toFixed(8)).toBe(createRng(0x5eed)().toFixed(8));
    expect(createRng(1)()).toBeCloseTo(0.6270739405881613, 12);
  });
});

describe("geometry", () => {
  const box = { left: 0, top: 0, width: 200, height: 100 };
  it("maps picture shares through fill, cover and contain", () => {
    expect(imagePoint(box, { w: 400, h: 200 }, "fill", { x: 0.5, y: 0.5 }, 0.5, 0.5)).toMatchObject({ x: 100, y: 50 });
    // cover: a square image in a 2:1 box is scaled to 200x200 and centred vertically.
    const c = imagePoint(box, { w: 100, h: 100 }, "cover", { x: 0.5, y: 0.5 }, 0.5, 0.5);
    expect(c).toMatchObject({ x: 100, y: 50, scale: 2 });
    expect(imagePoint(box, { w: 100, h: 100 }, "cover", { x: 0.5, y: 0 }, 0, 0).y).toBe(0);
    // contain: 100x100 at scale 1 centred horizontally.
    expect(imagePoint(box, { w: 100, h: 100 }, "contain", { x: 0.5, y: 0.5 }, 0, 0)).toMatchObject({ x: 50, y: 0, scale: 1 });
  });

  it("reads object-position percentages", () => {
    expect(parseFocal("30% 70%")).toEqual({ x: 0.3, y: 0.7 });
    expect(parseFocal("")).toEqual({ x: 0.5, y: 0.5 });
  });

  it("places a contained logo left and centred vertically", () => {
    expect(containLeft(400, 100, { left: 10, top: 0, width: 200, height: 100 })).toEqual({ left: 10, top: 25, width: 200, height: 50 });
  });

  it("unions and tests keep-outs", () => {
    expect(unionRect([null, { left: 0, top: 0, width: 10, height: 10 }, { left: 20, top: 5, width: 5, height: 20 }])).toEqual({ left: 0, top: 0, width: 25, height: 25 });
    expect(unionRect([])).toBeNull();
    expect(circleHitsRect({ x: 15, y: 5, r: 5 }, { left: 0, top: 0, width: 10, height: 10 })).toBe(true);
    expect(circleHitsRect({ x: 20, y: 5, r: 5 }, { left: 0, top: 0, width: 10, height: 10 })).toBe(false);
    const keep = [{ left: 0, top: 0, width: 10, height: 10 }, { x: 50, y: 50, r: 10 }];
    expect(clearOf({ left: 20, top: 20, width: 10, height: 10 }, keep)).toBe(true);
    expect(clearOf({ left: 5, top: 5, width: 10, height: 10 }, keep)).toBe(false);
    expect(clearOf({ left: 42, top: 42, width: 4, height: 4 }, keep)).toBe(false);
    expect(smoothstep(0, 1, 0.5)).toBe(0.5);
  });
});

describe("input", () => {
  it("tracks a smoothed velocity", () => {
    const p = trackPointer(null, 0, 0, 1000);
    expect(p).toEqual({ x: 0, y: 0, vx: 0, vy: 0, movedAt: 1000 });
    trackPointer(p, 10, 0, 1100); // 100 px/s, half-way
    expect(p.vx).toBeCloseTo(50);
    trackPointer(p, 10, 0, 1102); // under 4 ms: velocity kept
    expect(p.vx).toBeCloseTo(50);
    trackPointer(p, 110, 0, 2102); // after a pause: taken outright
    expect(p.vx).toBeCloseTo(100);
    expect(pointerAtRest(p, 2200)).toBe(false);
    expect(pointerAtRest(p, 3000)).toBe(true);
    expect(isTapClick(1000, 1600)).toBe(true);
    expect(isTapClick(1000, 1800)).toBe(false);
  });

  it("fades with scroll", () => {
    expect(scrollFade(0, 100, 500)).toBe(1);
    expect(scrollFade(300, 100, 500)).toBe(0.5);
    expect(scrollFade(900, 100, 500, 0.15)).toBe(0.15);
  });
});

describe("canvas + loop timing", () => {
  it("caps the backing store", () => {
    expect(canvasSize(100, 50, 2)).toEqual({ width: 200, height: 100, dpr: 2 });
    const big = canvasSize(2000, 1000, 2, 2_000_000);
    expect(big.width * big.height).toBeLessThanOrEqual(2_000_000 + 4000);
    expect(big.dpr).toBe(1);
  });

  it("budgets frames by governor level", () => {
    expect(frameBudgetMs(0)).toBeCloseTo(16.667, 2);
    expect(frameBudgetMs(2)).toBeCloseTo(33.333, 2);
    expect(tooSoon(1010, 1000, frameBudgetMs(0))).toBe(true);
    expect(tooSoon(1016, 1000, frameBudgetMs(0))).toBe(false);
    expect(tooSoon(5, 0, 16)).toBe(false);
  });

  it.each([
    [60, 60, 30],
    [75, 75, 25],
    [90, 45, 30],
    [120, 60, 30],
    [144, 72, 28.8],
    [165, 55, 33],
    [240, 60, 30],
  ])("on a %i Hz screen draws %f fps, and %f at level 2", (hz, full, cheap) => {
    const drawn = (level: number) => {
      let last = 0;
      let frames = 0;
      for (let i = 1; i <= hz * 10; i++) {
        const now = 1000 + (i * 1000) / hz;
        if (tooSoon(now, last, frameBudgetMs(level))) continue;
        last = now;
        frames++;
      }
      return frames / 10;
    };
    expect(Math.abs(drawn(0) - full)).toBeLessThan(0.2);
    expect(Math.abs(drawn(2) - cheap)).toBeLessThan(0.2);
  });

  it("steps the simulation by real time", () => {
    expect(stepSeconds(1000, 0)).toBeCloseTo(1 / 60);
    expect(stepSeconds(1200, 1000)).toBe(0.05);
  });
});

describe("logo pixels", () => {
  // A 40x20 "logo": two letters, a tall one (x 4..15, from y 2) and a short one (x 24..35, from y 8),
  // a speck at (20, 1), and a second line at y 16..19.
  const w = 40;
  const h = 20;
  const alpha = new Uint8ClampedArray(w * h);
  const fill = (x0: number, x1: number, y0: number, y1: number) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) alpha[y * w + x] = 255;
  };
  fill(4, 16, 2, 13);
  fill(24, 36, 8, 13);
  fill(20, 21, 1, 2);
  fill(2, 38, 16, 20);

  it("finds the first line of letters", () => {
    expect(firstInkLine(alpha, w, h)).toEqual({ top: 2, bottom: 13 });
  });

  it("finds letter tops, ignoring specks", () => {
    const tops = letterTops(alpha, w, h, { from: 0, to: 13, depth: 3 });
    expect(tops[8]).toBe(2);
    expect(tops[30]).toBe(8);
    expect(tops[20]).toBe(Infinity);
    expect(tops[0]).toBe(Infinity);
  });

  it("perches on the tops, spaced apart", () => {
    const tops = letterTops(alpha, w, h, { to: 13, depth: 3 });
    const pts = perchPoints(tops, { reach: 2, apart: 20 });
    expect(pts.length).toBe(2);
    expect(pts[0].y).toBe(2);
    expect(pts[1].y).toBe(8);
    expect(perchPoints(tops, { reach: 2, apart: 20, maxY: 5 })).toHaveLength(1);
  });
});
