import { describe, expect, it } from "vitest";
import { chooseStand, facePenetration, flatSpots, hammerBox, mjolnirScene } from "./layout";
import { MJOLNIR_DEFAULTS } from "./params";
import { hammerDims } from "./shape";

/** Tops for a logo like THOR: a wide bar at the left, a curve, a flat run at the right. */
function tops(): Float32Array {
  const t = new Float32Array(500).fill(Infinity);
  for (let x = 0; x < 80; x++) t[x] = 3;
  for (let x = 300; x < 360; x++) t[x] = Math.abs(x - 330) / 2;
  for (let x = 410; x < 455; x++) t[x] = 2 + (x % 3 === 0 ? 1 : 0);
  for (let x = 455; x < 470; x++) t[x] = 4 + (x - 455) * 3;
  return t;
}

describe("flatSpots", () => {
  it("finds the flat runs and drops curves and gaps", () => {
    const s = flatSpots(tops(), 48, 230, 30);
    expect(s.map((x) => [x.x0, x.x1])).toEqual([[48, 127], [458, 503]]);
    expect(s[1].y).toBe(232);
  });
  it("drops runs narrower than the minimum", () => {
    expect(flatSpots(tops(), 0, 0, 60).length).toBe(1);
  });
});

describe("chooseStand", () => {
  const spots = flatSpots(tops(), 48, 230, 30);
  it("stands on the rightmost clear spot, over the middle of its run", () => {
    const s = chooseStand(spots, 108, [], 66, 1);
    expect(s?.x0).toBe(458);
    expect(s && s.x >= 458 + 46 * 0.25 - 0.01 && s.x <= 503 - 45 * 0.25 + 0.01).toBe(true);
    expect(s?.penetration).toBe(0);
  });
  it("moves off a face", () => {
    const face = { x: 470, y: 150, r: 40 };
    const s = chooseStand(spots, 108, [face], 66, 1);
    expect(s?.x0).toBe(48);
    expect(s?.penetration).toBe(0);
  });
  it("perch 0 picks the leftmost clear spot", () => {
    expect(chooseStand(spots, 108, [], 66, 0)?.x0).toBe(48);
  });
  it("shrinks the head (to its minimum) when nothing is clear, and reports what is left", () => {
    const faces = [{ x: 90, y: 150, r: 60 }, { x: 480, y: 150, r: 60 }];
    const s = chooseStand(spots, 80, faces, 0, 1, 60);
    expect(s?.headW).toBeLessThan(80);
    expect(s?.penetration).toBeGreaterThan(0);
  });
});

describe("facePenetration", () => {
  it("is 0 when clear and the overlap depth otherwise", () => {
    const box = hammerBox(hammerDims(100), 200, 300);
    expect(facePenetration(box, [{ x: 600, y: 100, r: 50 }])).toBe(0);
    expect(facePenetration(box, [{ x: box.left - 10, y: 250, r: 30 }])).toBeCloseTo(20);
  });
});

describe("mjolnirScene", () => {
  const ink = { left: 48, top: 230, width: 499, height: 101 };
  it("sizes the head at 20% of the hero's height on desktop, standing on the letter", () => {
    const s = mjolnirScene({ width: 1425, height: 540, phone: false, params: MJOLNIR_DEFAULTS, ink, tops: tops(), faces: [] });
    expect(s.dims.headW).toBe(108);
    expect(s.footY).toBe(232);
    expect(s.rest.y).toBeCloseTo(232 - s.dims.headH / 2 + 1);
    // Whole hammer under the navbar.
    expect(hammerBox(s.dims, s.rest.x, s.footY).top).toBeGreaterThanOrEqual(64);
  });
  it("keeps the meta row and buttons out of the flight on desktop", () => {
    const column = { left: 48, top: 230, width: 480, height: 280 };
    const s = mjolnirScene({ width: 1425, height: 540, phone: false, params: MJOLNIR_DEFAULTS, ink, tops: tops(), faces: [], column });
    expect(s.keepOut).toEqual([{ left: 48, top: 335, width: 480, height: 175 }]);
  });
  it("on a phone: 30% of the logo's width, flying only above the meta row", () => {
    const phoneInk = { left: 65, top: 187, width: 260, height: 53 };
    const s = mjolnirScene({ width: 390, height: 417, phone: true, params: MJOLNIR_DEFAULTS, ink: phoneInk, tops: null, faces: [] });
    expect(s.dims.headW).toBe(78);
    expect(s.fly.top + s.fly.height).toBeLessThanOrEqual(phoneInk.top + phoneInk.height * 0.4 + 0.01);
    expect(s.keepOut).toEqual([]);
  });
  it("falls back to the logo box's top near its right end without pixels", () => {
    const s = mjolnirScene({ width: 1425, height: 540, phone: false, params: MJOLNIR_DEFAULTS, ink, tops: null, faces: [] });
    expect(s.footY).toBe(230);
    expect(s.rest.x).toBeGreaterThan(ink.left + ink.width * 0.75);
  });
  it("phone: stands on the R past Jane's face, inside the screen, larger than before", () => {
    // The phone picture (390x219, whole): Jane at (259, 149) r 27, Heimdall at (269, 53) r 31.
    const faces = [{ x: 195, y: 72, r: 51 }, { x: 113, y: 59, r: 31 }, { x: 269, y: 53, r: 31 }, { x: 136, y: 149, r: 35 }, { x: 259, y: 149, r: 27 }];
    const phoneInk = { left: 65, top: 187, width: 260, height: 53 };
    // THOR's tops as read on the phone: the T's bar (40px), the R's flat top (22px, then its bowl).
    const t = new Float32Array(260).fill(Infinity);
    for (let x = 1; x < 41; x++) t[x] = 2;
    for (let x = 224; x < 246; x++) t[x] = 1;
    for (let x = 246; x < 254; x++) t[x] = 2 + (x - 246) * 0.6;
    const s = mjolnirScene({ width: 390, height: 417, phone: true, params: MJOLNIR_DEFAULTS, ink: phoneInk, tops: t, faces });
    expect(s.stand.penetration).toBe(0);
    expect(s.dims.headW).toBeGreaterThanOrEqual(64);
    // On the R, not the T (the T puts it on Odin's face).
    expect(s.stand.x0).toBeGreaterThan(65 + 200);
    const box = hammerBox(s.dims, s.rest.x, s.footY);
    expect(box.left + box.width).toBeLessThanOrEqual(390);
  });
  it("desktop: a logo set high (beta's tagline pushes it up) shrinks the head rather than crossing the navbar", () => {
    // THOR at 1440x900 with a tagline: the logo's letters 48..547 x 170..270.
    const high = { left: 48, top: 170, width: 499, height: 100 };
    const s = mjolnirScene({ width: 1425, height: 540, phone: false, params: MJOLNIR_DEFAULTS, ink: high, tops: tops(), faces: [] });
    expect(s.stand.penetration).toBe(0);
    expect(hammerBox(s.dims, s.rest.x, s.footY).top).toBeGreaterThanOrEqual(64);
    // Still on the right-hand letter, not fled to the left.
    expect(s.stand.x0).toBeGreaterThan(high.left + high.width * 0.6);
    expect(s.dims.headW).toBeGreaterThanOrEqual(64);
  });
});
