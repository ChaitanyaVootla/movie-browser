import { describe, expect, it } from "vitest";
import {
  dilationFactor,
  earthHoursFor,
  formatFactor,
  formatSpan,
  HOURS_PER_YEAR,
  ISCO_RS,
  orbitSlowdown,
  planetHoursFor,
  splitHours,
} from "./time-dilation";

describe("time on Miller's planet", () => {
  it("turns the film's 1 hour = 7 years into 61,362", () => {
    expect(dilationFactor(7)).toBe(61362);
    expect(formatFactor(dilationFactor(7))).toBe("61,362");
  });

  it("one hour there is exactly seven years here", () => {
    expect(formatSpan(earthHoursFor(1, 7))).toBe("7 years");
  });

  it("23 years for Romilly is about 3 hours 17 minutes on the planet", () => {
    const planet = planetHoursFor(23 * HOURS_PER_YEAR, 7);
    expect(formatSpan(planet)).toBe("3 hours, 17 minutes");
  });

  it("a day on the planet", () => {
    expect(formatSpan(earthHoursFor(24, 7))).toBe("168 years");
  });

  it("splits hours into units and never goes negative", () => {
    expect(splitHours(25.5)).toEqual({ years: 0, days: 1, hours: 1, minutes: 30 });
    expect(splitHours(-3)).toEqual({ years: 0, days: 0, hours: 0, minutes: 0 });
    expect(formatSpan(0)).toBe("less than a minute");
  });
});

describe("a non-spinning hole", () => {
  it("slows an orbit at the innermost stable orbit by sqrt(2)", () => {
    const slow = orbitSlowdown(ISCO_RS);
    expect(slow).not.toBeNull();
    expect(slow ?? 0).toBeCloseTo(Math.SQRT2, 6);
    expect(formatFactor(slow ?? 0)).toBe("1.41");
  });

  it("has no circular orbit inside the photon sphere", () => {
    expect(orbitSlowdown(1.5)).toBeNull();
    expect(orbitSlowdown(1)).toBeNull();
  });

  it("tends to no slowdown far away", () => {
    expect(orbitSlowdown(1e6) ?? 0).toBeCloseTo(1, 5);
  });
});
