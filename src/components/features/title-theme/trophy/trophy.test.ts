import { describe, expect, it } from "vitest";
import { placeCup, tipped } from "./layout";
import { FALL, TURN, TURNS, chatter, createCup, knock, policeAt, speedFor, stepCup } from "./motion";
import { TILE, netAt } from "./pool";
import { BASE, FLOOR } from "./trophy.glsl";

const desk = { ink: { left: 48, top: 220, width: 500, height: 135 }, tops: null, settled: true, width: 1440, height: 540, phone: false };
const phone = { ink: { left: 83, top: 187, width: 224, height: 60 }, tops: null, settled: true, width: 390, height: 420, phone: true };

describe("where the cup stands", () => {
  it("beside the title on its baseline, a good third of the hero high", () => {
    const s = placeCup(desk, 1);
    expect(s.body.height / 540).toBeGreaterThan(0.3);
    expect(s.body.left).toBeGreaterThan(548);
    expect(s.body.left + s.body.width).toBeLessThan(785);
    expect(s.body.top + s.body.height).toBeCloseTo(355);
    expect(s.floor).toBeLessThan(355);
  });
  it("on a phone beside the last letter too, under the faces", () => {
    const s = placeCup(phone, 1);
    expect(s.body.left).toBeGreaterThan(307);
    expect(s.body.left + s.body.width).toBeLessThanOrEqual(390);
    expect(s.body.top).toBeGreaterThan(160);
    expect(s.body.height).toBeGreaterThan(55);
  });
  it("tips over the edge of its base: that edge does not move", () => {
    for (const lean of [0.3, -0.3]) {
      const at = tipped(lean);
      const px = Math.sign(lean) * BASE;
      // The edge after turning clockwise by the lean, then moved (y up).
      expect(px * Math.cos(lean) + FLOOR * Math.sin(lean) + at.x).toBeCloseTo(px);
      expect(-px * Math.sin(lean) + FLOOR * Math.cos(lean) - at.y).toBeCloseTo(FLOOR);
      expect(at.y).toBeLessThan(0);
    }
    expect(tipped(0)).toEqual({ x: 0, y: -0 });
  });
});

describe("how it rocks", () => {
  it("nearly falls, never does, flashes once at the top, and comes to rest", () => {
    for (const to of [1, -1] as const) {
      const s = createCup();
      knock(s, to);
      let [n, most, shots, last] = [0, 0, 0, 0];
      while (stepCup(s, 1 / 60) && n++ < 3000) {
        most = Math.max(most, Math.abs(s.lean));
        if (s.flash > last) shots++;
        last = s.flash;
      }
      expect(most).toBeGreaterThan(FALL * 0.75);
      expect(most).toBeLessThan(FALL);
      expect(shots).toBe(1);
      expect(n / 60).toBeLessThan(6);
      expect([s.lean, s.v, s.t]).toEqual([0, 0, -1]);
    }
  });
  it("more speed leans it further, and a scroll only makes it chatter", () => {
    expect(speedFor(0.9)).toBeGreaterThan(speedFor(0.5));
    const s = createCup();
    chatter(s, 5);
    let most = 0;
    while (stepCup(s, 1 / 60)) most = Math.max(most, Math.abs(s.lean));
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThan(FALL * 0.12);
    expect(s.shot).toBe(false);
  });
});

describe("the lights", () => {
  it("the police light rises and dies within each turn", () => {
    expect(policeAt(-1).on).toBe(0);
    for (let i = 0; i < TURNS; i++) {
      expect(policeAt(i * TURN).on).toBe(0);
      expect(policeAt((i + 0.5) * TURN).on).toBeGreaterThan(0.5);
    }
  });
  it("the pool's net is in range and joins at the tile's edge", () => {
    for (let i = 0; i < 40; i++) {
      const b = netAt((i * 7) / TILE, (i * 3) / TILE, 4.1);
      expect(b).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThanOrEqual(1);
    }
    expect(netAt(0, 0.3, 4.1)).toBeCloseTo(netAt(0.99999, 0.3, 4.1), 2);
  });
});

describe("a small window", () => {
  it("stands on the letters, smaller, off the cast", () => {
    const s = placeCup({ ink: { left: 48, top: 160, width: 500, height: 135 }, tops: null, settled: true, width: 1024, height: 480, phone: false }, 1);
    expect(s.perched).toBe(true);
    expect(s.body.left + s.body.width).toBeLessThan(1024 - 0.98 * 480);
    expect(s.body.top).toBeGreaterThan(0);
    expect(s.body.height).toBeGreaterThan(480 * 0.2);
    expect(placeCup(desk, 1).perched).toBe(false);
  });
});
