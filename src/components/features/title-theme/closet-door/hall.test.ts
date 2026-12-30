import { describe, expect, it } from "vitest";
import { hangFrom, POST } from "./hall";

const door = { left: 584, width: 68, height: 136 };
describe("where the door hangs", () => {
  it("stays beside the title where that is left of the station", () => {
    expect(hangFrom({ left: 480, top: 0, width: 960, height: 540 }, { left: 590, width: 91, height: 182 }, 260, 34, 0.2)).toBeNull();
  });
  it("hangs above the title, clear of the station and the rail, in a smaller window", () => {
    const at = hangFrom({ left: 205, top: 0, width: 819, height: 461 }, door, 181, 34, 0.2);
    expect(at?.right).toBe(false);
    if (!at) return;
    expect(at.body.left + at.body.width).toBeLessThan(205 + 819 * POST);
    expect(at.body.top + at.body.height).toBeLessThan(181);
    expect(at.body.top - at.body.height * 0.2).toBeGreaterThanOrEqual(33.9);
    expect(at.body.height).toBeGreaterThan(90);
  });
  it("hangs above Mike's cap when the station is off the page, and leaves to the right", () => {
    const at = hangFrom({ left: -439, top: 0, width: 1259, height: 708 }, { left: 587, width: 130, height: 260 }, 444, 34, 0.2);
    expect(at?.right).toBe(true);
    if (!at) return;
    expect(at.body.top + at.body.height).toBeLessThan(708 * 0.385);
    expect(at.body.left).toBeGreaterThan(392);
    expect(at.body.left + at.body.width).toBeLessThan(820);
  });
});
