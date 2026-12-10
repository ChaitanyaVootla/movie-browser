import { describe, expect, it } from "vitest";
import { fallRate, fallShift, fallSpeed, fallStep } from "./probe";
import { earthHoursFor, formatSpan, hoursOf, planetHoursFor } from "./time-dilation";

describe("a probe falling in", () => {
  it("starts at rest, unshifted except by gravity", () => {
    expect(fallSpeed(5.999, 6)).toBeLessThan(0.02);
    expect(fallShift(5.999, 6)).toBeCloseTo(Math.sqrt(1 - 1 / 6), 1);
  });

  it("reaches the speed of light at the horizon, but stops on a far-away clock", () => {
    expect(fallSpeed(1.000001, 6)).toBeGreaterThan(0.999);
    expect(fallRate(1.000001, 6)).toBeLessThan(1e-5);
    expect(fallShift(1.000001, 6)).toBeLessThan(1e-3);
  });

  it("reddens all the way in", () => {
    let last = Infinity;
    for (let r = 5.9; r > 1.01; r -= 0.1) {
      const g = fallShift(r, 6);
      expect(g).toBeLessThan(last);
      last = g;
    }
  });

  it("never gets below the horizon however long you watch", () => {
    let r = 6;
    for (let i = 0; i < 4000; i += 1) r = fallStep(r, 6, 0.05);
    expect(r).toBeGreaterThanOrEqual(1);
    expect(r).toBeLessThan(1.001);
  });
});

describe("the Miller's planet clock", () => {
  it("turns the film's 23 years, 4 months, 8 days into 3 hours 20 on the planet", () => {
    const earth = hoursOf({ years: 23, months: 4, days: 8 });
    expect(formatSpan(planetHoursFor(earth, 7))).toBe("3 hours, 20 minutes");
  });

  it("turns planet time into Earth time", () => {
    expect(formatSpan(earthHoursFor(1, 7))).toBe("7 years");
    expect(formatSpan(earthHoursFor(hoursOf({ minutes: 15 }), 7))).toBe("1 year, 273 days");
    expect(formatSpan(earthHoursFor(8, 7))).toBe("56 years");
    expect(formatSpan(earthHoursFor(hoursOf({ hours: 2, minutes: 49 }), 7))).toBe("19 years, 261 days");
  });

  it("adds a span up in hours", () => {
    expect(hoursOf({ days: 1, hours: 2, minutes: 30 })).toBe(26.5);
    expect(hoursOf({})).toBe(0);
  });
});
