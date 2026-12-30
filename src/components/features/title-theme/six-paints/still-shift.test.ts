import { describe, expect, it } from "vitest";
import { shiftFor } from "./still-shift";

describe("shiftFor", () => {
  it("makes just enough room, none when there is enough", () => {
    expect(shiftFor(1440, 660, 864, 682)).toBe(22);
    expect(shiftFor(1920, 990, 1200, 682)).toBe(0);
  });
  it("never moves the men off the page", () => {
    expect(shiftFor(820, 0, 700, 682)).toBe(106);
    expect(shiftFor(820, 0, 900, 682)).toBe(0);
  });
});
