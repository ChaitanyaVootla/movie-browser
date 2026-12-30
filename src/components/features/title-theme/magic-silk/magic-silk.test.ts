import { describe, expect, it } from "vitest";
import { actorOf, moveActor } from "./letters";
import { MOST_HOLDS, Sheet } from "./sheet";
import { farAt, stageOf, type Measured } from "./stage";

/** The page as measured at five widths (still 16:9, at the right; above the title on narrow ones). */
const PAGES: Record<string, Measured> = {
  390: { width: 390, height: 420, phone: true, box: { left: 189, top: 0, width: 201, height: 219 }, logo: { left: 13, top: 144, width: 364, height: 76 }, rows: [{ left: 30, top: 236, width: 340, height: 40 }] },
  820: { width: 820, height: 640, phone: false, box: { left: 0, top: 0, width: 820, height: 461 }, logo: { left: 32, top: 380, width: 640, height: 104 }, rows: [{ left: 48, top: 512, width: 560, height: 40 }] },
  1440: { width: 1440, height: 540, phone: false, box: { left: 480, top: 0, width: 960, height: 540 }, logo: { left: 48, top: 215, width: 710, height: 86 }, rows: [{ left: 62, top: 334, width: 550, height: 44 }] },
  1920: { width: 1920, height: 760, phone: false, box: { left: 570, top: 0, width: 1350, height: 760 }, logo: { left: 48, top: 306, width: 852, height: 104 }, rows: [{ left: 62, top: 440, width: 550, height: 44 }] },
};

describe("magic-silk: the stage", () => {
  for (const [name, page] of Object.entries(PAGES)) {
    const s = stageOf(page);
    it(`${name}: the letters stand in order, on the page`, () => {
      const big = s.letters.filter((l) => l.line === 1);
      expect(big).toHaveLength(8);
      for (let k = 1; k < big.length; k++) expect(big[k].x).toBeGreaterThan(big[k - 1].x + big[k - 1].w);
      expect(big[7].x + big[7].w).toBeLessThanOrEqual(page.width);
      expect(Math.min(...s.letters.map((l) => l.y))).toBeGreaterThanOrEqual(0);
    });
    it(`${name}: the silk hangs on the last letter, off the faces and the text`, () => {
      const last = s.letters[s.letters.length - 1];
      const [a, b] = s.hooks;
      expect(a.x - a.half).toBeLessThan(last.x);
      expect(b.x + b.half).toBeGreaterThan(last.x + last.w);
      for (const h of s.hooks) {
        expect(h.x + h.half).toBeLessThan(farAt(s, h.y));
        // Gathered: it takes less room than the cloth it holds.
        expect(h.pleat.squeeze).toBeLessThan(1);
        if (s.roof) expect(h.y).toBeGreaterThanOrEqual(s.roof.y);
      }
    });
  }
});

describe("magic-silk: a letter", () => {
  it("goes down through the boards, comes up and stands in its place again", () => {
    const { letters, cap, floors } = stageOf(PAGES[1440]);
    const a = actorOf(letters[5], 5, floors[1]);
    a.going = "up";
    a.dy = cap;
    let n = 0;
    while (moveActor(a, letters[5].h, cap, 1 / 60) && n < 400) n++;
    expect(n).toBeLessThan(180);
    expect(a.dy).toBeCloseTo(0, 3);
    expect(a.going).toBe("still");
  });
});

describe("magic-silk: the sheet as the hand meets it", () => {
  const sheet = () => {
    const s = new Sheet(11, 9, 100, 80);
    s.lay((u, v) => [u * 100, v * 80, 0]);
    return s;
  };
  it("finds the point under a finger, and the front one of two layers", () => {
    const s = sheet();
    expect(s.nearest(51, 39).node).toBe(s.node(0.5, 0.5));
    s.p.set([50, 40, 30], s.node(0, 0) * 4);
    expect(s.nearest(50, 40).node).toBe(s.node(0, 0));
    expect(s.near(140, 40, 12)).toBe(false);
    expect(s.near(108, 40, 12)).toBe(true);
  });
  it("a new hold takes the point where it is, an old one goes on from where it was", () => {
    const s = sheet();
    const node = s.node(0.5, 0);
    s.hold([{ node, x: 60, y: -5, z: 9, wide: 1 }]);
    expect(s.held[0]).toMatchObject({ fromX: 50, fromY: 0, fromZ: 0, x: 60 });
    s.hold([{ node, x: 70, y: -9, z: 9, wide: 1 }]);
    expect(s.held[0]).toMatchObject({ fromX: 60, fromY: -5, x: 70 });
    s.hold(Array.from({ length: 9 }, (_, k) => ({ node: k, x: 0, y: 0, z: 0, wide: 0 })));
    expect(s.held).toHaveLength(MOST_HOLDS);
  });
  it("knows when it is pulled tight", () => {
    const s = sheet();
    const node = s.node(0.5, 0.5);
    expect(s.strain(node)).toBeCloseTo(1, 2);
    s.p[node * 4] += 30;
    expect(s.strain(node)).toBeGreaterThan(1.2);
  });
});
