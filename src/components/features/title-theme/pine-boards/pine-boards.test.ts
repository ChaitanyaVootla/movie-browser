import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import type { SurfaceScene } from "../kit/surface";
import { clearOf, placeFor } from "./layout";
import { PINE_BOARDS } from "./pine-boards";
import { FULL, SLIVERS, SLOTS, Stack } from "./stack";

function scene(width: number, height: number, ink: SurfaceScene["ink"], still: SurfaceScene["still"]): SurfaceScene {
  const people = (PINE_BOARDS.people ?? []).map(([u, v]) => ({ x: still.left + u * still.width, y: still.top + v * still.height }));
  return { width, height, phone: width < 768, ink, still, people, corner: { x: 0, y: 0 }, texts: [{ left: ink.left, top: ink.top + ink.height + 32, width: 460, height: 23 }] };
}
const laptop = scene(1440, 540, { left: 48, top: 264, width: 500, height: 91 }, { left: 484, top: 0, width: 956, height: 538 });
const narrow = scene(1024, 462, { left: 48, top: 190, width: 485, height: 88 }, { left: 214, top: 0, width: 801, height: 451 });

function setUp() {
  const snaps: { x: number; last: boolean }[] = [];
  const at = placeFor(laptop);
  const stack = new Stack(at, laptop.height, createRng(3), { snapped: (x, _power, last) => snaps.push({ x, last }), arrived: () => undefined });
  const run = (seconds: number) => {
    let moving = true;
    for (let i = 0; i < seconds * 60; i++) moving = stack.step(1 / 60);
    return moving;
  };
  return { stack, snaps, run, at };
}

describe("where the planks lie", () => {
  it("keeps the page's own title where there is room, and shrinks it where a fighter stands", () => {
    expect(placeFor(laptop).title.width).toBe(500);
    const small = placeFor(narrow);
    expect(small.title.width).toBeLessThan(485);
    expect(clearOf(small, narrow.people)).toBe(true);
  });
  it("never lies on the line under the title", () => {
    for (const s of [laptop, narrow]) expect(placeFor(s).bottom).toBeLessThan(s.texts[0].top);
  });
});

describe("the stack", () => {
  it("breaks as many as the blow is strong, one after the other, where it was struck", () => {
    const { stack, snaps, run } = setUp();
    expect(stack.strike(300, 2, 1)).toBe(2);
    run(0.02);
    expect(snaps).toHaveLength(1);
    expect(snaps[0].x).toBe(300);
    run(0.2);
    expect(snaps).toHaveLength(2);
    expect(stack.whole()).toHaveLength(FULL - 2);
  });
  it("tells when the last one is gone, and only then", () => {
    const { stack, snaps, run } = setUp();
    stack.strike(300, 9, 1.3);
    run(1);
    expect(snaps.map((s) => s.last)).toEqual([false, false, false, false, false, true]);
  });
  it("is full, whole and at rest again after new ones were pushed in", () => {
    const { stack, run } = setUp();
    stack.strike(300, 9, 1.3);
    run(1);
    stack.refill(true);
    expect(stack.whole().every((p) => !p.burnt)).toBe(true);
    stack.burn();
    expect(run(6)).toBe(false);
    expect(stack.whole().map((p) => p.depth)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(stack.whole().every((p) => p.slide === 0 && p.burnt)).toBe(true);
    expect(stack.planks).toHaveLength(FULL);
  });
  it("stays within the places it can draw, however fast somebody clicks", () => {
    const { stack, run } = setUp();
    for (let i = 0; i < 40; i++) {
      stack.strike(100 + i * 9, (i % 3) * 3 + 1, 1.3);
      if (i % 4 === 3) stack.refill(false);
      run(0.12);
      expect(stack.slivers.length).toBeLessThanOrEqual(SLIVERS);
      expect(stack.planks.length).toBeLessThanOrEqual(SLOTS);
    }
  });
});
