import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { midAt, placeScroll } from "./layout";
import { Scroll } from "./scroll";
import { Smoke } from "./smoke";

const ink = { left: 48, top: 118, width: 477, height: 214 };
const desk = placeScroll(1440, 540, ink, { left: 0, top: 0, width: 2560, height: 540 }, 368);

function made(scene = desk) {
  const smoke = new Smoke(createRng(3));
  return { scroll: new Scroll(scene, createRng(7), smoke), smoke };
}

/** Steps for `seconds`; false when nothing moves any more. */
function run(scroll: Scroll, seconds: number): boolean {
  let moves = true;
  for (let t = 0; t < seconds; t += 1 / 60) {
    moves = scroll.step(1 / 60);
    // The stage has painted the ink.
    scroll.wet = false;
  }
  return moves;
}

describe("ink scroll", () => {
  it("ends above the texts and keeps its signs between the title and the roll", () => {
    expect(midAt(desk, 0) + desk.half).toBeLessThan(368);
    expect(desk.signs.length).toBeGreaterThan(4);
    for (const p of desk.signs) {
      expect(p.x - desk.size / 2).toBeGreaterThanOrEqual(ink.left + ink.width);
      expect(p.x + desk.size / 2).toBeLessThan(desk.open - desk.r);
    }
  });

  it("stays left of the people on a narrow page", () => {
    const narrow = placeScroll(820, 540, { left: 32, top: 150, width: 410, height: 184 }, { left: -300, top: 0, width: 1500, height: 540 }, 380);
    expect(narrow.open + narrow.r).toBeLessThan(-300 + 0.3 * 1500);
  });

  it("comes to rest after a gust, a pull and a click", () => {
    const { scroll } = made();
    scroll.breeze();
    scroll.hold(500);
    run(scroll, 0.5);
    expect(scroll.x).toBeLessThan(560);
    scroll.letGo();
    scroll.click(1, { x: 200, y: 200 });
    expect(run(scroll, 9)).toBe(false);
    expect(scroll.x).toBe(desk.open);
  });

  it("drinks the oldest ink, so scribbling never fills the paper", () => {
    const { scroll } = made();
    for (let i = 0; i < 900; i++) {
      scroll.draw({ x: 300 + 220 * Math.sin(i * 0.31), y: 215 + 60 * Math.cos(i * 0.47) }, 1500);
      scroll.step(1 / 60);
    }
    const points = scroll.marks.filter((m) => m.home === undefined).reduce((n, m) => n + m.points.length, 0);
    expect(points).toBeLessThan(1300);
    scroll.letGo();
    expect(run(scroll, 7)).toBe(false);
  });

  it("does the trick once, however often it is asked, and stands open and written again", () => {
    const { scroll, smoke } = made();
    expect(scroll.puff()).toBe(true);
    run(scroll, 0.5);
    expect(smoke.busy).toBe(true);
    expect(scroll.puff()).toBe(false);
    run(scroll, 0.9);
    // The title is free again.
    expect(run(scroll, 0.4) && smoke.busy).toBe(false);
    expect(run(scroll, 7)).toBe(false);
    expect(scroll.x).toBe(desk.open);
    expect(new Set(scroll.marks.map((m) => m.home)).size).toBe(desk.signs.length);
  });
});
