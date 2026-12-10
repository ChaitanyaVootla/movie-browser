import { describe, expect, it } from "vitest";
import { PAINT_CAN_DEFAULTS, parsePaintCanParams } from "./params";

describe("paint-can params", () => {
  it("gives the defaults for nothing or rubbish", () => {
    expect(parsePaintCanParams(undefined)).toEqual(PAINT_CAN_DEFAULTS);
    expect(parsePaintCanParams({ size: "big", swing: NaN })).toEqual(PAINT_CAN_DEFAULTS);
  });
  it("clamps authored values", () => {
    const p = parsePaintCanParams({ size: 9, swing: 2, period: "2", faceR: -1 });
    expect(p.size).toBe(1.4);
    expect(p.swing).toBe(10);
    expect(p.period).toBe(2);
    expect(p.faceR).toBe(0);
  });
});
