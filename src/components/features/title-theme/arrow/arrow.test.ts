import { describe, expect, it } from "vitest";
import { chuteFlight } from "./chute";
import { placeArrows } from "./layout";
import { brushShaft, createVolley, dropOpacity, shoot, stepVolley } from "./motion";
import { bendShape, bendSlope, vaneHeight } from "./paint-arrow";
import { ARROW_DEFAULTS, parseArrowParams } from "./params";

const ledge = { tops: null, settled: true };
const DESK = placeArrows({ ...ledge, ink: { left: 48, top: 146, width: 500, height: 178 }, width: 1440, height: 540, phone: false }, 1);
const PHONE = placeArrows({ ...ledge, ink: { left: 83, top: 187, width: 225, height: 80 }, width: 390, height: 467, phone: true }, 1);

describe("where they hit", () => {
  it("every arrow ends inside the hero, clear of its right edge", () => {
    for (const s of [DESK, PHONE]) {
      for (const slot of s.slots) {
        expect(slot.x + Math.cos(slot.angle) * s.length).toBeLessThan(s.width - 4);
        expect(slot.y + Math.sin(slot.angle) * s.length).toBeGreaterThan(0);
      }
    }
  });
  it("on a desktop it stands at least a fifth of the hero high", () => {
    expect(-Math.sin(DESK.slots[0].angle) * DESK.length).toBeGreaterThan(540 * 0.2);
  });
});

describe("the volley", () => {
  const settle = (v: ReturnType<typeof createVolley>, seconds = 20) => {
    let hits = 0;
    let moving = true;
    for (let i = 0; i < 60 * seconds && moving; i++) {
      const r = stepVolley(v, 1 / 60, DESK);
      hits += r.hits.length;
      moving = r.moving;
    }
    return { hits, moving };
  };
  it("a new arrow hits once, the old one drops out, and one is left", () => {
    const v = createVolley();
    for (let round = 0; round < 7; round++) {
      expect(shoot(v)).toBe(true);
      expect(settle(v)).toEqual({ hits: 1, moving: false });
      const left = v.shafts.filter((s) => s.phase === "stuck");
      expect(left).toHaveLength(1);
      expect(v.scars.filter((a) => a > 0)).toHaveLength(1);
      expect(v.scars[left[0].slot]).toBe(1);
    }
  });
  it("never puts two arrows in one hole, however fast one clicks", () => {
    const v = createVolley();
    for (let i = 0; i < 300; i++) {
      if (i % 7 === 0) shoot(v);
      stepVolley(v, 1 / 60, DESK);
      const taken = v.shafts.filter((s) => s.phase === "stuck" || s.phase === "fly").map((s) => s.slot);
      expect(new Set(taken).size).toBe(taken.length);
    }
    expect(settle(v).moving).toBe(false);
  });
  it("a hand brushing it sets it quivering, within what ash can bend", () => {
    const v = createVolley();
    const [s] = v.shafts;
    let far = 0;
    for (let i = 0; i < 60; i++) {
      brushShaft(s, 1, 0.9, i % 2 ? 4000 : -4000, DESK.length);
      stepVolley(v, 1 / 60, DESK);
      far = Math.max(far, Math.abs(s.flex.x));
    }
    expect(far).toBeGreaterThan(2);
    expect(far).toBeLessThanOrEqual(DESK.length * 0.14);
    expect(dropOpacity({ ...s, y: 0 }, DESK)).toBe(1);
  });
});

describe("its shape", () => {
  it("bends like a rod held at one end", () => {
    expect(bendShape(0)).toBe(0);
    expect(bendShape(1)).toBe(1);
    expect(bendSlope(0)).toBe(0);
    expect(bendSlope(1)).toBeCloseTo(1.5);
  });
  it("the feather starts and ends at the shaft", () => {
    expect(vaneHeight(0)).toBe(0);
    expect(vaneHeight(1)).toBe(0);
    expect(vaneHeight(0.75)).toBeGreaterThan(0.95);
  });
});

it("the parachute starts and ends unseen", () => {
  const flight = chuteFlight(-50, 300, 27, 1);
  expect(flight[0].opacity).toBe("0");
  expect(Number(flight[flight.length - 1].opacity)).toBe(0);
});
it("params fall back to the defaults", () => {
  expect(parseArrowParams({ gift: "soon" })).toEqual(ARROW_DEFAULTS);
});
