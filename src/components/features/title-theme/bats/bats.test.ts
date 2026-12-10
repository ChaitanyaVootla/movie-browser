import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { batFrame, createBat, hangPoint, launch, nearHanging, peekOf, stepBat, stepSway, FRAMES } from "./colony";
import { batLength, ceilingRoosts, fallbackRoosts, fitRoosts, letterBottoms, roomAt, roostsFromBottoms } from "./layout";
import { BATS_DEFAULTS, parseBatsParams } from "./params";

describe("bats params", () => {
  it("defaults, clamps and rounds", () => {
    expect(parseBatsParams(undefined)).toEqual(BATS_DEFAULTS);
    expect(parseBatsParams({ size: 9, count: "5.4", restless: -1, ceiling: 0 })).toEqual({ size: 1.5, count: 5, restless: 0, ceiling: 0 });
    expect(parseBatsParams({ count: "x" }).count).toBe(BATS_DEFAULTS.count);
  });
});

describe("bats layout", () => {
  it("sizes a bat for the hero", () => {
    expect(batLength(540, false, 1)).toBe(54);
    expect(batLength(400, true, 1)).toBe(40);
    expect(batLength(540, false, 0.6)).toBeLessThan(batLength(540, false, 1));
  });

  it("finds the undersides of letters", () => {
    // Two bars: columns 2..5 end at row 6, columns 10..13 end at row 9.
    const w = 16;
    const h = 12;
    const alpha = new Uint8ClampedArray(w * h);
    for (let y = 1; y < 6; y++) for (let x = 2; x <= 5; x++) alpha[y * w + x] = 255;
    for (let y = 1; y < 9; y++) for (let x = 10; x <= 13; x++) alpha[y * w + x] = 255;
    const b = letterBottoms(alpha, w, h, 2);
    expect(b[3]).toBe(6);
    expect(b[11]).toBe(9);
    expect(b[8]).toBe(-Infinity);
  });

  it("puts roosts on the low points of the letters, spaced apart", () => {
    const n = 400;
    const bottoms = new Float32Array(n).fill(-Infinity);
    for (let x = 20; x < 380; x++) if (Math.floor(x / 40) % 2 === 0) bottoms[x] = 30;
    const roosts = roostsFromBottoms(bottoms, { left: 100, top: 200, width: 400, height: 30 }, 50);
    expect(roosts.length).toBeGreaterThanOrEqual(4);
    for (const r of roosts) expect(r.y).toBeCloseTo(230, 0);
    for (let i = 1; i < roosts.length; i++) expect(roosts[i].x - roosts[i - 1].x).toBeGreaterThanOrEqual(24);
  });

  it("keeps bats off what is under the logo, and shrinks them only when nothing else fits", () => {
    const roosts = fallbackRoosts({ left: 0, top: 0, width: 400, height: 10 }, 8);
    const badge = { left: 0, top: 30, width: 120, height: 20 };
    expect(roomAt(roosts[0], 50, [badge])).toBe(18);
    expect(roomAt(roosts[7], 50, [badge])).toBe(Infinity);
    const fit = fitRoosts(roosts, 50, 4, [badge], createRng(1));
    expect(fit.L).toBe(50);
    expect(fit.roosts).toHaveLength(4);
    for (const r of fit.roosts) expect(r.x).toBeGreaterThan(120);
    // A bar under the whole logo: they shrink to fit above it.
    const tight = fitRoosts(roosts, 50, 4, [{ left: 0, top: 44, width: 400, height: 20 }], createRng(1));
    expect(tight.L).toBeLessThan(50);
    expect(tight.L).toBeGreaterThanOrEqual(24);
    expect(tight.roosts.length).toBeGreaterThanOrEqual(3);
  });
});

describe("bats and a tagline under the logo", () => {
  const roosts = fallbackRoosts({ left: 48, top: 240, width: 500, height: 32 }, 10);
  // The tagline: a line of text across the whole logo, 33px under the letters.
  const tagline = { left: 48, top: 305, width: 576, height: 44 };

  it("no bat hangs over the tagline: they shorten a little, or none hangs", () => {
    const fit = fitRoosts(roosts, 54, 8, [tagline], createRng(2), Math.round(54 * 0.7));
    for (const r of fit.roosts) expect(r.y + fit.L).toBeLessThanOrEqual(tagline.top);
    // 31px of room is under the floor of 38: nothing fits, nothing hangs.
    expect(fit.roosts).toHaveLength(0);
    const roomy = fitRoosts(roosts, 54, 8, [{ ...tagline, top: 318 }], createRng(2), Math.round(54 * 0.7));
    expect(roomy.roosts.length).toBeGreaterThanOrEqual(3);
    expect(roomy.L).toBeLessThan(54);
    for (const r of roomy.roosts) expect(r.y + roomy.L).toBeLessThanOrEqual(318);
    expect(fitRoosts([], 54, 8, [tagline], createRng(2))).toEqual({ roosts: [], L: 54 });
  });

  it("the ceiling takes them instead, clear of the navbar's links", () => {
    const up = ceilingRoosts(1425, 54, false);
    expect(up.length).toBeGreaterThan(8);
    for (const p of up) {
      expect(p.y).toBe(0);
      expect(p.x).toBeLessThanOrEqual(1425 * 0.58);
    }
    const nav = [{ left: 24, top: 0, width: 410, height: 44 }];
    const fit = fitRoosts(up, 54, 8, nav, createRng(2), 54);
    expect(fit.L).toBe(54);
    expect(fit.roosts).toHaveLength(8);
    for (const r of fit.roosts) expect(r.x - 54 * 0.26).toBeGreaterThan(434);
    // A phone keeps them on the dark side of the picture.
    for (const p of ceilingRoosts(390, 43, true)) expect(p.x).toBeLessThanOrEqual(390 * 0.46);
  });
});

describe("bats colony", () => {
  const rng = () => createRng(7);

  it("a startled bat leaves up and away from the threat, and comes home to its own place", () => {
    const r = rng();
    const b = createBat({ x: 300, y: 330 }, r);
    launch(b, 1000, 50, 1400, 540, { x: 340, y: 360 }, 0, r);
    expect(b.state).toBe("out");
    expect(b.p[3].y).toBeLessThan(0);
    expect(b.p[3].x).toBeLessThan(300);
    const first = batFrame(b, 1010);
    expect(first?.unfurl).toBeLessThan(1);
    // It drops before it climbs.
    const early = batFrame(b, 1000 + b.dur * 0.15);
    expect(early && early.y).toBeGreaterThan(hangPoint(b, 50).y);
    let now = 1000;
    let guard = 0;
    while (b.state !== "hang" && guard++ < 4000) {
      now += 16;
      stepBat(b, now, 50, r);
      const f = batFrame(b, now);
      if (f) {
        expect(f.frame).toBeGreaterThanOrEqual(0);
        expect(f.frame).toBeLessThan(FRAMES);
        expect(Number.isFinite(f.x + f.y + f.bank + f.scale)).toBe(true);
      }
    }
    expect(b.state).toBe("hang");
    expect(batFrame(b, now)).toBeNull();
    // It lands with speed in it, rocks, and comes to rest.
    expect(Math.abs(b.swayV)).toBeGreaterThan(1);
    let t = 0;
    while (stepSway(b, 1 / 60) && t++ < 2000);
    expect(b.sway).toBe(0);
    expect(t).toBeLessThan(600);
  });

  it("the whole colony goes out to the right, each in its turn", () => {
    const r = rng();
    const b = createBat({ x: 300, y: 330 }, r);
    launch(b, 1000, 50, 1400, 540, null, 250, r);
    expect(b.p[3].x).toBeGreaterThan(1400);
    expect(batFrame(b, 1100)).toBeNull();
    expect(batFrame(b, 1300)).not.toBeNull();
    // A bat already in the air is not launched again.
    const p3 = b.p[3];
    launch(b, 1200, 50, 1400, 540, null, 0, r);
    expect(b.p[3]).toBe(p3);
  });

  it("only hanging, calm bats near the point are startled, nearest first", () => {
    const r = rng();
    const bats = [100, 160, 600].map((x) => createBat({ x, y: 300 }, r));
    bats[1].calmAt = 5000;
    expect(nearHanging(bats, { x: 150, y: 330 }, 50, 90, 1000)).toEqual([bats[0]]);
    expect(nearHanging(bats, { x: 150, y: 330 }, 50, 90, 6000)[0]).toBe(bats[1]);
  });

  it("a stretch opens and closes smoothly", () => {
    const b = createBat({ x: 0, y: 0 }, rng());
    b.peekAt = 1000;
    expect(peekOf(b, 900)).toBe(0);
    expect(peekOf(b, 2100)).toBeCloseTo(1, 1);
    expect(peekOf(b, 1100)).toBeLessThan(0.1);
    expect(peekOf(b, 4000)).toBe(0);
  });
});
