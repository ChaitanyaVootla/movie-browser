import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { chainOf, MIRROR_S, skipsOf, spotFor, touchLake } from "./acts";
import { dishRoom, KINDS, writeDish } from "./dish";
import { bodyOf, FARTHEST, isOpen, lakeOf, nearest, openNear, outOfBoats, roomRound, stationsOf, wAt, yOf, type Measured } from "./lake";
import { createLamp } from "./lamps";
import { begin, blow, createPlay, lampAt, letGo, lift, MOST_LAMPS, paceOf, putOut, stepPlay, stir, type Play } from "./play";

const box = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });
const DESK: Measured = {
  width: 1440, height: 540, phone: false, photo: box(479, 0, 961, 540), fade: [479, 336, 1], dusk: [540, 119], ink: box(48, 122, 459, 180),
  rows: [box(62, 334, 544, 22), box(62, 357, 70, 22), box(48, 390, 91, 21), box(48, 422, 314, 32), box(48, 466, 223, 42)],
};
const TABLET: Measured = { ...DESK, width: 820, height: 708, photo: box(-439, 0, 1259, 708), fade: [0, 754, 0.82], dusk: [708, 156], ink: box(32, 326, 459, 160), rows: [box(46, 511, 544, 22), box(32, 598, 314, 32), box(32, 642, 223, 42)] };
const PHONE: Measured = { width: 390, height: 467, phone: true, photo: box(0, 0, 390, 219), fade: [-2, 1, 0], dusk: [187, 80], ink: box(93, 187, 204, 80), rows: [box(30, 279, 341, 20), box(30, 299, 184, 20), box(38, 353, 314, 32)] };
const PAGES = [["desk", DESK], ["tablet", TABLET], ["phone", PHONE]] as const;

const evening = (m: Measured, seed = 3): Play => {
  const p = createPlay(lakeOf(m, 1), createRng(seed), 1, 13);
  begin(p);
  return p;
};
const run = (p: Play, seconds: number, each?: () => void) => {
  for (let i = 0; i < seconds * 60; i++) {
    stepPlay(p, 1 / 60);
    each?.();
  }
};
const quiet = (p: Play) => Object.assign(p, { nextGust: 1e9, nextLamp: 1e9 });

describe.each(PAGES)("the lake on a %s", (_, m) => {
  const l = lakeOf(m, 1);
  it("keeps every lamp off the text, the logo and the boats", () => {
    for (let seed = 1; seed < 12; seed++) {
      const { near, mid, far } = stationsOf(l, createRng(seed));
      expect(near.length).toBeGreaterThan(0);
      for (const s of [...near, ...mid, ...far]) {
        expect(roomRound(l, bodyOf(l, s.x, s.w))).toBeGreaterThanOrEqual(0);
        expect(isOpen(l, s.x, s.w, 0)).toBe(true);
      }
    }
  });
  it("has a near lamp of at least 16% of the picture's height, and w and y agree", () => {
    const b = bodyOf(l, 0, nearest(l));
    expect(b.height / (l.phone ? m.photo.height : m.height)).toBeGreaterThan(0.16);
    expect(wAt(l, yOf(l, 0.4))).toBeCloseTo(0.4);
  });
  it("finds water for a click anywhere", () => {
    for (let x = 5; x < m.width; x += 41)
      for (let y = 5; y < m.height; y += 37) {
        const s = spotFor(l, x, y);
        expect(isOpen(l, s.x, s.w, 0)).toBe(true);
      }
  });
  it("skips outwards over open water, and lights the calm outwards from the click", () => {
    const from = openNear(l, m.width * 0.7, 0.8);
    const way = skipsOf(l, from);
    expect(way.length).toBeGreaterThanOrEqual(3);
    expect(way[way.length - 1].w).toBeLessThan(way[0].w);
    const chain = chainOf(l, from, [], createRng(5), 40);
    expect(chain.length).toBeGreaterThan(12);
    expect(chain[0].w).toBeGreaterThan(chain[chain.length - 1].w);
  });
});

describe("the evening", () => {
  it("lights up by itself, from the far lamps to the near ones", () => {
    const p = quiet(evening(DESK)) as Play;
    expect(p.lamps.every((a) => !a.flame.burning)).toBe(true);
    run(p, 0.75);
    const lit = p.lamps.filter((a) => a.flame.burning);
    expect(lit.length).toBeGreaterThan(0);
    expect(lit.length).toBeLessThan(p.lamps.length);
    run(p, 1.5);
    expect(p.lamps.every((a) => a.flame.burning)).toBe(true);
  });
  it("a gust takes one flame at most, and a neighbour lights it again", () => {
    const p = quiet(evening(DESK)) as Play;
    run(p, 3);
    const a = p.lamps.filter((v) => v.w > 0.4)[1];
    blow(p, 0.8, a.id);
    run(p, 5);
    expect(p.lamps.filter((v) => !v.flame.burning)).toEqual([a]);
    run(p, 32);
    expect(a.flame.burning).toBe(true);
  });
  it("lights every single one of them again, however lonely it lies", () => {
    const n = evening(DESK).lamps.length;
    for (let i = 0; i < n; i++) {
      const p = quiet(evening(DESK)) as Play;
      run(p, 3);
      const a = p.lamps[i];
      putOut(p, a);
      let took = 0;
      run(p, 40, () => (took += a.flame.burning ? 0 : 1 / 60));
      expect(took, `lamp ${i} waits`).toBeLessThan(24);
      expect(a.flame.burning, `lamp ${i} at ${Math.round(a.x)}, ${a.w.toFixed(2)}`).toBe(true);
    }
  });
  it("goes on for ten minutes: never too many, never off the lake, no number lost, text left in peace", () => {
    for (const [, m] of PAGES) {
      const p = evening(m, 8);
      let worst = 0;
      run(p, 600, () => {
        worst = Math.max(worst, p.lamps.length);
        for (const a of p.lamps) {
          if (!Number.isFinite(a.x + a.w + a.h + a.roll.x + a.flame.lean.x)) throw new Error("lost a number");
          if (a.w > nearest(p.lake) * 1.02) throw new Error("off the lake");
          if (Math.abs(outOfBoats(p.lake, a.x, a.w)) > p.lake.unit * 0.6) throw new Error(`among the boats: ${a.x} ${a.w}`);
        }
      });
      expect(worst).toBeLessThanOrEqual(MOST_LAMPS + 4);
      expect(p.lamps.filter((a) => a.w > 0.3).length).toBeGreaterThan(1);
    }
  }, 30_000); // A long simulation: seconds alone, more with every other test beside it.
  it("rests when only the swell moves", () => {
    const p = quiet(evening(DESK)) as Play;
    run(p, 6);
    expect(paceOf(p)).toBe(16);
    touchLake(p, 705, 470);
    expect(paceOf(p)).toBe(60);
  });
});

describe("the hand", () => {
  it("may click as often as it likes: nobody ends up among the boats, and the crowd thins out again", () => {
    const p = evening(DESK);
    run(p, 3);
    for (let i = 0; i < 30; i++) {
      touchLake(p, 520 + ((i * 131) % 700), 390 + ((i * 47) % 130));
      run(p, 0.18);
    }
    run(p, 14);
    for (const a of p.lamps) expect(Math.abs(outOfBoats(p.lake, a.x, a.w))).toBeLessThan(6);
    run(p, 60);
    expect(p.lamps.length).toBeLessThanOrEqual(MOST_LAMPS + 2);
  });
  it("stirs lamps along and bends a flame on a quick stroke, without putting others out", () => {
    const p = quiet(evening(DESK)) as Play;
    run(p, 3);
    const a = p.lamps.filter((v) => v.w > 0.5)[0];
    const x0 = a.x;
    for (let i = 0; i < 12; i++) {
      stir(p, a.x - 40 + i * 6, yOf(p.lake, a.w), 700, 0, 1 / 60);
      stepPlay(p, 1 / 60);
    }
    expect(a.vx).toBeGreaterThan(8);
    run(p, 0.6);
    expect(a.x).toBeGreaterThan(x0);
    expect(p.rings.length).toBeGreaterThan(0);
  });
  it("lifts the lamp under it, which drips, and sets it down on open water", () => {
    const p = quiet(evening(DESK)) as Play;
    run(p, 3);
    const a = p.lamps.filter((v) => v.w > 0.6)[0];
    const y = yOf(p.lake, a.w) - 8;
    expect(lampAt(p, a.x, y, 2)).toBe(a);
    lift(p, a, a.x, y);
    if (p.held) p.held.y = y - 120;
    let wax = 0;
    run(p, 1.6, () => (wax = Math.max(wax, p.drops.filter((d) => d.kind === "wax").length)));
    expect(a.h).toBeGreaterThan(p.lake.unit);
    expect(wax).toBeGreaterThan(0);
    letGo(p);
    run(p, 3);
    expect(a.mode).toBe("float");
    expect(isOpen(p.lake, a.home.x, a.home.w, 0)).toBe(true);
  });
  it("one click leaves one lamp, the second more, the third fills the lake and gives it back", () => {
    for (const [, m] of PAGES) {
      const p = quiet(evening(m)) as Play;
      run(p, 3);
      const at = openNear(p.lake, m.width * 0.68, 0.7);
      const click = () => touchLake(p, at.x, yOf(p.lake, at.w));
      const n0 = p.lamps.length;
      click();
      run(p, 2.5);
      expect(p.lamps.length).toBeGreaterThanOrEqual(Math.min(n0 + 1, m.phone ? 11 : 16));
      const before = new Set(p.lamps);
      click();
      run(p, 3.5);
      expect(p.lamps.filter((a) => !before.has(a)).length).toBeGreaterThan(1);
      click();
      run(p, 5);
      expect(p.calm).toBeGreaterThan(0.9);
      expect(p.lamps.filter((a) => a.guest && a.flame.burning).length).toBeGreaterThan(12);
      run(p, MIRROR_S + 5);
      expect(p.calm).toBeLessThan(0.05);
      expect(p.lamps.some((a) => a.guest)).toBe(false);
    }
  });
});

it("a dish has a shape without holes, and no two are alike", () => {
  const data = dishRoom();
  for (let k = 0; k < KINDS; k++) writeDish(2, k, data);
  expect(data.every((v) => Number.isFinite(v))).toBe(true);
  expect(data.slice(0, 64)).not.toEqual(data.slice(data.length / 2, data.length / 2 + 64));
  expect(createLamp(createRng(1), { x: 0, w: FARTHEST }, true).flame.burning).toBe(true);
});
