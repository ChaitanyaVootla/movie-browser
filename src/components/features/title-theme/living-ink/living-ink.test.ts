import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { climbMap, wetsAt, type ClimbMap } from "./climb";
import { createInk } from "./ink";
import { keepClear, onHer, roomFor, type Measured } from "./layout";
import { flourish } from "./line";
import { createHangs, settle, shake } from "./hangs";
import { LOGO, SERIFS } from "./space";
import { createSplash } from "./splash";

/** Nine upright bars where the title has its letters. */
function bars(): Uint8Array {
  const alpha = new Uint8Array(LOGO.w * LOGO.h);
  for (let k = 0; k < 9; k++) for (let y = 12; y < 114; y++) for (let x = 8 + k * 55; x < 32 + k * 55; x++) alpha[y * LOGO.w + x] = 255;
  return alpha;
}
function read(): ClimbMap {
  const run = climbMap(bars());
  let r = run.next();
  while (!r.done) r = run.next();
  return r.value;
}
const map = read();
const desk: Measured = { ink: { left: 48, top: 195, width: 500, height: 129 }, width: 1440, figure: { left: 850, right: 1060, top: 110, bottom: 540 }, top: 66, bottom: 354, phone: false };
const phone: Measured = { ink: { left: 65, top: 187, width: 260, height: 67 }, width: 390, figure: { left: 163, right: 230, top: 40, bottom: 165 }, top: 0, bottom: 264, phone: true };
const tablet: Measured = { ...desk, ink: { left: 32, top: 379, width: 500, height: 129 }, width: 820, figure: { left: 90, right: 320, top: 150, bottom: 700 }, bottom: 530 };
const start = (m: Measured = desk) => {
  const ink = createInk(map, 1, createRng(4));
  ink.setRoom(roomFor(m));
  ink.settle();
  return ink;
};
const run = (ink: ReturnType<typeof start>, seconds: number) => {
  let busy = true;
  for (let t = 0; t < seconds; t += 1 / 60) busy = ink.step(1 / 60);
  return busy;
};

describe("the climb", () => {
  it("finds every letter and wets it from the feet up", () => {
    expect(map.letters).toHaveLength(9);
    const [foot, head] = [wetsAt(map, 20, 110), wetsAt(map, 20, 16)];
    expect(foot).toBeLessThan(head);
    expect(map.owner[60 * LOGO.w + 45]).toBe(-1);
  });
});

describe("where it may be", () => {
  it.each([["desk", desk], ["phone", phone], ["tablet", tablet]] as const)("writes its flourish in view and off her: %s", (_, m) => {
    const room = roomFor(m);
    const line = flourish(room.strip, room.beside, room.under);
    expect(line.length).toBeGreaterThan(60);
    expect(line.length).toBeLessThan(420);
    for (const p of line) {
      expect(p.x).toBeGreaterThan(room.view.x0);
      expect(p.x).toBeLessThan(room.view.x1);
      expect(p.y - p.r).toBeGreaterThan(room.view.y0);
      expect(p.y).toBeLessThan(room.view.y1);
      expect(onHer(room, p.x, p.y)).toBe(false);
    }
  });
  it("slides a point off her", () => {
    const room = roomFor(phone);
    const p = keepClear(room, { x: (195 - 65) / 0.52, y: (100 - 187) / 0.52 });
    expect(onHer(room, p.x, p.y)).toBe(false);
  });
  it("ends above the tagline", () => {
    for (const m of [desk, phone, tablet]) {
      const room = roomFor(m);
      expect(room.ink.top + room.view.y1 * room.scale).toBeLessThanOrEqual(m.bottom);
    }
  });
});

describe("the ink", () => {
  it("rests after settling, and after each of its acts", () => {
    const ink = start();
    expect(run(ink, 1)).toBe(false);
    for (const act of ["climb", "drip", "reach", "flash"] as const) {
      expect(ink.whim(act)).toBe(true);
      expect(run(ink, 7)).toBe(false);
    }
  });
  it("leaves the struck letter and is home within two seconds, all three times", () => {
    const ink = start();
    const home = Array.from(ink.levels.goal);
    for (const [k, wait] of [[3, 2], [5, 2.6], [4, 6]] as const) {
      ink.strike({ x: 20 + k * 55, y: 60 });
      run(ink, 0.7);
      expect(Math.min(...ink.levels.goal)).toBeLessThan(Math.min(...home));
      run(ink, wait);
      Array.from(ink.levels.goal).forEach((g, i) => expect(g).toBeCloseTo(home[i], 0));
      expect(run(ink, 5)).toBe(false);
    }
  });
  it("reaches for a pointer, with one arm over the letters and none after a blow", () => {
    const ink = start();
    const still = ink.pen.segCount;
    const hover = (y: number, s: number) => {
      for (let t = 0; t < s; t += 1 / 60) {
        ink.pointer({ x: 225, y, speed: 60 });
        ink.step(1 / 60);
      }
      return ink.pen.segCount - still;
    };
    const above = hover(-30, 1.2);
    expect(above).toBeGreaterThan(10);
    expect(hover(60, 1.5)).toBeLessThanOrEqual(16);
    ink.strike({ x: 225, y: 60 });
    run(ink, 3.2);
    expect(ink.pen.segCount).toBe(still);
  });
  it("pulls back when the pointer comes too fast, and dares again later", () => {
    const ink = start();
    const still = ink.pen.segCount;
    const hover = (speed: number, s: number) => {
      for (let t = 0; t < s; t += 1 / 60) {
        ink.pointer({ x: 225, y: -30, speed });
        ink.step(1 / 60);
      }
      return ink.pen.segCount - still;
    };
    expect(hover(60, 1.6)).toBeGreaterThan(10);
    expect(hover(1400, 0.4)).toBeLessThanOrEqual(0);
    expect(hover(60, 2)).toBeGreaterThan(10);
  });
  it("keeps the first stroke while the next one is written", () => {
    const ink = start();
    const still = ink.pen.segCount;
    const stroke = (x: number) => {
      ink.press({ x, y: -60 });
      for (let i = 0; i < 25; i++) {
        ink.drag({ x: x + i * 3, y: -60 + i * 1.6 });
        ink.step(1 / 60);
      }
      ink.lift();
    };
    stroke(60);
    const one = ink.pen.segCount - still;
    run(ink, 0.5);
    stroke(200);
    run(ink, 0.5);
    expect(one).toBeGreaterThan(10);
    expect(ink.pen.segCount - still).toBeGreaterThan(one * 1.6);
  });
  it("does not refill an emptied letter when an earlier climb ends", () => {
    const ink = start();
    ink.whim("climb");
    run(ink, 0.6);
    ink.force(2);
    run(ink, 1.9);
    expect(Math.max(...ink.levels.goal)).toBeLessThan(0);
  });
  it("lets a line be drawn, keeps it for a breath and drops it", () => {
    const ink = start();
    ink.press({ x: 60, y: -40 });
    for (let i = 0; i < 40; i++) {
      ink.drag({ x: 60 + i * 9, y: -40 + 20 * Math.sin(i / 5) });
      ink.step(1 / 60);
    }
    const resting = start().pen.segCount;
    ink.lift();
    run(ink, 0.6);
    expect(ink.pen.segCount).toBeGreaterThan(resting + 30);
    expect(run(ink, 6)).toBe(false);
  });
  it("draws nothing that is not a number", () => {
    const ink = start(phone);
    for (let go = 0; go < 3; go++) {
      ink.force(go);
      for (let i = 0; i < 360; i++) {
        ink.step(i % 7 ? 1 / 60 : 0.05);
        const { segs, beads, segCount, beadCount } = ink.pen;
        for (let j = 0; j < segCount * 6; j++) if (!Number.isFinite(segs[j])) throw new Error(`segment ${j}`);
        for (let j = 0; j < beadCount * 6; j++) if (!Number.isFinite(beads[j])) throw new Error(`bead ${j}`);
      }
    }
  });
});

describe("the throw", () => {
  const letter = map.letters[3];
  const from = Array.from({ length: 60 }, (_, i) => ({ x: letter.x0 + 2 + (i % 20), y: 72 + Math.floor(i / 20) * 14 }));
  const fly = (m: Measured, seed: number, side = 1, watch?: (s: ReturnType<typeof createSplash>, t: number, room: ReturnType<typeof roomFor>) => void) => {
    const splash = createSplash(map, createRng(seed));
    const room = roomFor(m);
    splash.throwInk({ from, side, room });
    const home = { share: 0, hits: 0 };
    let t = 0;
    const on = { wet: (_: number, y: number) => y > 80, hit: () => void home.hits++, home: (_x: number, _r: number, share: number) => void (home.share += share) };
    for (; t < 4 && splash.step(1 / 60, on); t += 1 / 60) watch?.(splash, t, room);
    return { ...home, t };
  };
  it("throws sizes at least six to one apart, most of the weight to the struck side", () => {
    for (const side of [-1, 1]) {
      fly(desk, 5, side, (s, t) => {
        if (Math.abs(t - 0.4) > 0.009) return;
        const r = s.bodies.map((b) => b.r);
        expect(Math.max(...r) / Math.min(...r)).toBeGreaterThan(6);
        const m = s.bodies.reduce((n, b) => n + b.r ** 3, 0);
        const x = s.bodies.reduce((n, b) => n + b.x * b.r ** 3, 0) / m;
        expect((x - (letter.x0 + letter.x1) / 2) * side).toBeGreaterThan(12);
      });
    }
  });
  it("never stands still: from the blow to the last drop the heavy ones keep moving", () => {
    fly(desk, 5, 1, (s, t) => {
      const up = s.bodies.filter((b) => b.age > 0 && b.hit < 0 && b.r > 3);
      if (t > 0.1 && up.length > 2) expect(up.reduce((n, b) => n + Math.hypot(b.vx, b.vy), 0) / up.length).toBeGreaterThan(38);
    });
  });
  it.each([["desk", desk], ["phone", phone], ["tablet", tablet]] as const)("comes home whole within two seconds, hits letters, stays in view and off her: %s", (_, m) => {
    for (const seed of [1, 2, 3, 9]) {
      const { share, hits, t } = fly(m, seed, seed % 2 ? 1 : -1, (s, _t, room) => {
        for (const b of s.bodies) {
          expect(Number.isFinite(b.x + b.y + b.r)).toBe(true);
          expect(b.y).toBeGreaterThan(room.view.y0);
          if (b.r > 4) expect(onHer(room, b.x, b.y)).toBe(false);
        }
      });
      expect(share).toBeGreaterThan(0.93);
      expect(hits).toBeGreaterThan(6);
      expect(t).toBeLessThan(2);
    }
  });
});

describe("the drops at the serifs", () => {
  it("hangs two at most, far apart, and never twice in a row at one place", () => {
    const random = createRng(3);
    const hangs = createHangs(1, random);
    const high = hangs.filter((h) => h.falls);
    expect(high).toHaveLength(2);
    const seen = new Set<number>();
    for (let i = 0; i < 40; i++) {
      const h = high[i % 2];
      const was = h.site;
      shake(h);
      settle(h, hangs, random);
      expect(h.site).not.toBe(was);
      expect(Math.abs(high[0].x - high[1].x)).toBeGreaterThan(100);
      seen.add(h.site);
    }
    expect(seen.size).toBeGreaterThan(SERIFS.length - 3);
  });
});
