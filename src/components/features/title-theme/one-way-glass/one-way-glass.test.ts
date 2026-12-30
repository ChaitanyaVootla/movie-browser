import { describe, expect, it } from "vitest";
import { Lamp } from "./lamp";
import { paneFor } from "./room";

const ink = { left: 48, top: 103, width: 456, height: 198 };

describe("the lamp behind the glass", () => {
  it("runs to the hand, swings past the vertical on the way and comes to rest exactly there", () => {
    const lamp = new Lamp(0);
    let tipped = 0;
    let steps = 0;
    while (lamp.step(1 / 60, 400) && steps < 1200) {
      tipped = Math.max(tipped, Math.abs(lamp.tilt));
      steps++;
    }
    expect(steps).toBeLessThan(600);
    expect(tipped).toBeGreaterThan(0.08);
    expect(tipped).toBeLessThanOrEqual(0.5);
    expect([lamp.x, lamp.tilt]).toEqual([400, 0]);
  });

  it("stays in bounds after a very slow frame", () => {
    const lamp = new Lamp(0);
    for (let i = 0; i < 20; i++) lamp.step(3, 500);
    expect(Math.abs(lamp.x - 500)).toBeLessThan(120);
  });
});

describe("where the pane hangs", () => {
  it("ends before the people and leaves room beside the title for who is mirrored", () => {
    const pane = paneFor(ink, 1440, false, 777, true);
    expect(pane.hangs).toBe(1);
    expect(pane.right).toBeLessThan(777 - 40);
    expect(pane.right - (ink.left + ink.width)).toBeGreaterThan(150);
  });

  it("has no end where there is no room, and no pane where the title stands on somebody", () => {
    expect(paneFor(ink, 1024, false, 520, true).hangs).toBe(2);
    expect(paneFor(ink, 820, false, 20, false).hangs).toBe(0);
  });
});
