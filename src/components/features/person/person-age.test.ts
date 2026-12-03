import { describe, expect, it } from "vitest";
import { calculateAge } from "./person-hero";

describe("calculateAge", () => {
  it("counts whole years to today, from calendar days", () => {
    expect(calculateAge("1974-11-11", null, "2026-12-03")).toBe(52);
    expect(calculateAge("1974-12-04", null, "2026-12-03")).toBe(51); // birthday tomorrow
    expect(calculateAge("1974-12-03", null, "2026-12-03")).toBe(52); // birthday today
  });
  it("stops at the death day, and knows nothing without a day", () => {
    expect(calculateAge("1930-01-01", "1990-06-01", "2026-12-03")).toBe(60);
    expect(calculateAge("1974-11-11", null, null)).toBeNull();
    expect(calculateAge(null, null, "2026-12-03")).toBeNull();
  });
});
