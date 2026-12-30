import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import type { SurfaceScene } from "../kit/surface/measure";
import { Timeline } from "../kit/surface/events";
import { berth, headroom, jackBeside, nearness, PEOPLE, placeSea, type Air } from "./place";
import { layLine, LONG, newLine, NODES, radiusAt, REST, TALL, tipOf } from "./pose";
import { CROWN_LIFE, MOST_DROPS, Sea } from "./sea";
import { Swimmer } from "./swim";
import { RINGS } from "./water.glsl";

const room = (o: Partial<SurfaceScene>): SurfaceScene => ({ width: 1440, height: 580, phone: false, ...o }) as SurfaceScene;
const wide = room({
  still: { left: 552, top: 0, width: 960, height: 540 },
  ink: { left: 48, top: 250, width: 500, height: 74 },
  texts: [{ left: 48, top: 356, width: 468, height: 24 }, { left: 48, top: 422, width: 314, height: 32 }],
});
const phone = room({ width: 390, height: 439, phone: true, still: { left: 0, top: 0, width: 390, height: 219 }, ink: { left: 20, top: 187, width: 351, height: 52 }, texts: [{ left: 17, top: 251, width: 356, height: 164 }] });
/** Jack as a box, far from her place at rest. */
const air: Air = { toPeople: (x) => (x > 730 && x < 1364 ? -1 : Math.min(Math.abs(x - 820), Math.abs(x - 1364))), toLetters: () => 99 };
const free: Air = { toPeople: () => 999, toLetters: () => 99 };

describe("sea-tail body", () => {
  it("is thick at the hips, thin at the root of the fluke and never nothing", () => {
    const r = Array.from({ length: NODES }, (_, i) => radiusAt(i / (NODES - 1)));
    expect(Math.min(...r)).toBeGreaterThan(3);
    expect(r[4]).toBeGreaterThan(2 * radiusAt(0.86));
  });

  it("comes out of the water at one point, whatever she does, and keeps her length", () => {
    for (const p of [REST, { ...REST, a0: 0.4, a1: 1.1, a2: 2.9 }, { ...REST, a0: -0.5, a1: -0.4, up: 0.7 }]) {
      const l = layLine(p, 1.3, 0.12, newLine());
      let long = 0;
      let crossed = false;
      for (let i = 1; i < NODES; i++) {
        const [a, b] = [l.at.subarray(i * 4 - 4, i * 4), l.at.subarray(i * 4, i * 4 + 4)];
        long += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        if (!crossed && a[1] <= 0 && b[1] > 0) {
          const k = -a[1] / (b[1] - a[1]);
          expect(a[0] + (b[0] - a[0]) * k).toBeCloseTo(0, 3);
          crossed = true;
        }
      }
      expect(crossed).toBe(true);
      expect(long).toBeCloseTo(LONG, 1);
    }
  });

  it("is under the water when she has gone down", () => {
    const l = layLine({ ...REST, up: -0.1, spread: 0.3 }, 0, 0, newLine());
    expect(l.root[1]).toBeLessThan(0);
    expect(tipOf(layLine(REST, 0, 0, newLine()))[1]).toBeGreaterThan(0.7 * TALL);
  });
});

describe("sea-tail place", () => {
  it("stands between the title and his pistol, out of the lowest strip", () => {
    const s = placeSea(wide);
    expect(s.home.x).toBeGreaterThan(548 + 40 * s.size);
    expect(s.home.x).toBeLessThan(552 + 0.18 * 960);
    expect(s.home.y).toBeGreaterThan(s.horizon);
    expect(s.home.y).toBeLessThan(wide.height - 60);
    expect(s.home.y - TALL * s.size).toBeGreaterThan(0);
  });

  it("stands above the title on a phone, inside the picture", () => {
    const s = placeSea(phone);
    expect(s.home.y).toBeLessThanOrEqual(phone.ink.top + 6);
    expect(s.home.y - TALL * s.size).toBeGreaterThan(0);
    expect(s.end[1]).toBeLessThan(PEOPLE[0][0] * phone.still.width);
  });

  it("is smaller far out", () => {
    const s = placeSea(wide);
    expect(nearness(s, s.home.y)).toBeCloseTo(1);
    expect(nearness(s, s.horizon + 10)).toBeLessThan(0.5);
  });

  it("never comes up through him, the title or the texts", () => {
    const s = placeSea(wide);
    expect(headroom(s, air, 900, s.home.y)).toBe(0);
    expect(headroom(s, free, 200, 440)).toBeLessThan(0.34);
    for (const x of [60, 200, 400, 640, 900, 1100, 1430])
      for (const y of [340, 420, 500]) {
        const at = berth(s, air, x, y);
        const home = at.x === s.home.x && at.y === s.home.y;
        expect(home || headroom(s, air, at.x, at.y) >= 0.34).toBe(true);
        expect(air.toPeople(at.x, at.y)).toBeGreaterThan(0);
      }
  });

  it("moves the still only to the right, and keeps his face in it", () => {
    for (const [width, left, w, right] of [[1024, 205, 819, 548], [1280, 427, 853, 548], [1440, 480, 960, 548], [1920, 917, 1003, 548]]) {
      const m = jackBeside({ width, height: 540 }, { left, top: 0, width: w, height: (w * 9) / 16 }, right);
      expect(m.left).toBeGreaterThanOrEqual(left);
      expect(m.left + 0.556 * w).toBeLessThan(width);
    }
    const tablet = jackBeside({ width: 820, height: 708 }, { left: -439, top: 0, width: 1259, height: 708 }, 532);
    expect(tablet.left + 0.556 * 1259 * tablet.scale).toBeLessThan(820);
  });
});

const newSea = (wetted = () => {}) => new Sea(createRng(5), 1, () => 99, wetted);

describe("sea-tail water", () => {
  it("throws a crown, drops and rings, and comes to rest", () => {
    const sea = newSea();
    sea.strike(600, 440, 190, 0.3);
    expect(sea.crowns).toHaveLength(1);
    expect(sea.drops.length).toBeGreaterThan(300);
    let t = 0;
    while (sea.step(1 / 60, false) && t < 20) t += 1 / 60;
    expect(t).toBeGreaterThan(CROWN_LIFE);
    expect(t).toBeLessThan(10);
    expect(sea.drops).toHaveLength(0);
    const flow = sea.flow;
    sea.step(1 / 60, false);
    expect(sea.flow).toBe(flow);
  });

  it("holds its limits when she strikes again and again", () => {
    const sea = newSea();
    for (let i = 0; i < 12; i++) {
      sea.strike(600, 440, 190, 0);
      sea.ring(300 + i, 420, 0.4);
    }
    expect(sea.drops.length).toBeLessThanOrEqual(MOST_DROPS);
    expect(sea.crowns.length).toBeLessThanOrEqual(3);
    expect(sea.rings).toHaveLength(RINGS * 4);
  });

  it("wets the letters that its drops meet", () => {
    let met = 0;
    const sea = new Sea(createRng(5), 1, () => -1, () => met++);
    sea.strike(600, 440, 190, 0);
    sea.step(1 / 60, false);
    expect(met).toBeGreaterThan(0);
  });
});

describe("sea-tail herself", () => {
  const make = (around: Air = air) => {
    const s = placeSea(wide);
    const time = new Timeline();
    const sea = newSea();
    const she = new Swimmer(s, around, createRng(9), time, sea);
    let now = 0;
    const run = (seconds: number) => {
      let moves = false;
      for (let t = 0; t < seconds; t += 1 / 60) {
        time.step((now += 1 / 60));
        moves = she.step(1 / 60);
      }
      return moves;
    };
    return { s, sea, she, run };
  };

  it("stands still until something happens", () => {
    expect(make().run(1)).toBe(false);
  });

  it("strikes, slips under, comes home and rests", () => {
    const { s, sea, she, run } = make();
    she.strike(-1, 190);
    run(0.7);
    expect(sea.crowns).toHaveLength(1);
    // The heavy water falls beside the title, not on the texts under it.
    expect(sea.crowns[0].x).toBeGreaterThanOrEqual(s.ink.left + s.ink.width);
    expect(run(13)).toBe(false);
    expect([she.state, she.x, she.y]).toEqual(["stand", s.home.x, s.home.y]);
    expect(she.pose().up).toBeCloseTo(1, 1);
  });

  it("goes where she is called, as far as there is room, and leaves when told", () => {
    const shut = make();
    shut.she.goTo(1430, 440);
    shut.run(8);
    // No room at the edge beside him: she comes up nearer to her place.
    expect(shut.she.state).toBe("stand");
    expect(shut.she.x).toBeLessThan(730);
    const { she, run } = make(free);
    she.goTo(1200, 440);
    run(8);
    expect([she.state, she.x]).toEqual(["stand", 1200]);
    she.leave();
    run(6);
    expect(she.hidden).toBe(true);
  });
});
