import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { breachAt, sceneOf, seenAt, shiftOf, type Hero, type Scene } from "./layout";
import { buildWall, crack, meshOf, CORNER, type Pt } from "./masonry";
import { STONE_BREACH_DEFAULTS } from "./params";
import { Play } from "./play";
import { STATE } from "./renderer";

const wide: Hero = {
  width: 1440, height: 540, phone: false,
  logo: { left: 48, top: 229, width: 500, height: 95 },
  rows: [{ left: 48, top: 356, width: 530, height: 23 }, { left: 48, top: 466, width: 223, height: 42 }],
  photo: { left: 480, top: 0, width: 960, height: 540 },
};
const phone: Hero = {
  width: 390, height: 437, phone: true,
  logo: { left: 65, top: 187, width: 260, height: 49 },
  rows: [{ left: 16, top: 249, width: 358, height: 39 }],
  photo: { left: 0, top: 0, width: 390, height: 219 },
};
const sceneFor = (h: Hero): Scene => {
  const s = sceneOf(h);
  if (!s) throw new Error("no scene");
  return s;
};
const run = <T>(g: Generator<void, T, void>): T => {
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
};
const standing = (p: Play) => p.bodies.filter((b) => b.mode === "rest").length;
const playOf = (h: Hero) => {
  const s = sceneFor(h);
  return { s, p: new Play(s, run(buildWall(s, 1)), STONE_BREACH_DEFAULTS, createRng(3)) };
};
const pass = (p: Play, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) p.step(1 / 60);
};

describe("where he stands", () => {
  it("moves the still clear of the title and keeps his right hand in the picture", () => {
    const s = sceneFor(wide);
    expect(s.shift).toBeGreaterThan(100);
    expect(s.photo.left + 0.69 * s.photo.width).toBeLessThan(wide.width - 20);
    expect(s.breach.x - s.breach.left).toBeGreaterThan(wide.logo.left + wide.logo.width + 100);
    expect(shiftOf(phone, 0.58)).toBe(0);
  });
  it("never covers him, and leaves wall behind the title", () => {
    for (const h of [wide, phone]) {
      const s = sceneFor(h);
      for (const [x, y] of [[0.312, 0.4], [0.69, 0.44], [0.48, 0.17]]) expect(breachAt(s.breach, s.photo.left + x * s.photo.width, s.photo.top + y * s.photo.height)).toBeLessThan(0.85);
      expect(breachAt(s.breach, h.logo.left + h.logo.width / 2, h.logo.top + h.logo.height)).toBeGreaterThan(1.1);
    }
  });
});

describe("the wall", () => {
  it("breaks along the same line from both sides", () => {
    const [a, b]: Pt[] = [[10, 20], [70, 55]];
    const there = crack(a, b, 8);
    const back = crack(b, a, 8);
    expect(there.slice(1)).toEqual(back.slice(1).reverse());
  });
  it("makes as many corners as it says, all of them numbers, and nothing floats in the hole", () => {
    const s = sceneFor(wide);
    const { pieces } = run(buildWall(s, 1));
    const mesh = run(meshOf(s, pieces));
    expect(mesh.every(Number.isFinite)).toBe(true);
    expect(mesh[mesh.length - 1]).toBe(pieces.length - 1);
    expect(mesh.length % (3 * CORNER)).toBe(0);
    expect(pieces.length).toBeLessThan(1600);
    expect(pieces.filter((p) => !p.gone && breachAt(s.breach, p.x, p.y) < 0.8)).toHaveLength(0);
  });
});

describe("him", () => {
  it("is not touched by any stone, seen from where the eye is", () => {
    for (const h of [wide, phone]) {
      const s = sceneFor(h);
      const { pieces } = run(buildWall(s, 1));
      const points = [[0.3125, 0.386], [0.33, 0.42], [0.689, 0.44], [0.48, 0.14], [0.51, 0.2]].map(([x, y]) => ({ x: s.photo.left + x * s.photo.width, y: s.photo.top + y * s.photo.height }));
      let nearest = Infinity;
      for (const p of pieces) {
        if (p.gone) continue;
        for (const z of p.deep ? [-0.42 * s.thick, -s.thick] : [0, -0.42 * s.thick]) {
          for (const q of p.rim) {
            const at = seenAt(s.cam, q[0], q[1], z);
            for (const o of points) nearest = Math.min(nearest, Math.hypot(at.x - o.x, at.y - o.y));
          }
        }
      }
      expect(nearest).toBeLessThan(Infinity);
      expect(nearest).toBeGreaterThan(9 * s.s);
    }
  });
});

describe("the hand", () => {
  it("breaks stone out where it strikes, and the wall is whole again later", () => {
    const { s, p } = playOf(wide);
    pass(p, 4);
    const before = standing(p);
    expect(p.click(s.spot.x, s.spot.y)).toBe(true);
    pass(p, 0.5);
    expect(standing(p)).toBeLessThan(before);
    pass(p, 25);
    expect(standing(p)).toBe(before);
  });
  it("a fast stroke breaks all along its way, a tremble does nothing", () => {
    const { p } = playOf(wide);
    pass(p, 4);
    const before = standing(p);
    p.press(300, 60);
    p.drag(305, 62);
    pass(p, 0.1);
    expect(standing(p)).toBe(before);
    p.drag(800, 90);
    p.release();
    pass(p, 0.3);
    expect(before - standing(p)).toBeGreaterThan(12);
  });
  it("the third go brings all of it down, and it stands again; the numbers for the shader stay numbers", () => {
    const { s, p } = playOf(wide);
    pass(p, 4);
    const before = standing(p);
    for (let i = 0; i < 3; i++) {
      p.click(s.spot.x + i * 30, s.spot.y - i * 20);
      pass(p, i < 2 ? 0.4 : 3);
    }
    expect(standing(p)).toBe(0);
    expect(p.moment().open).toBeGreaterThan(0.95);
    pass(p, 7);
    expect(standing(p)).toBe(before);
    expect(p.moment().open).toBe(0);
    expect(p.state.length % STATE).toBe(0);
    expect(p.state.every(Number.isFinite)).toBe(true);
  });
  it("three blows into an open hole count like any others", () => {
    const { p } = playOf(wide);
    pass(p, 4);
    p.press(560, 280);
    for (let x = 560; x <= 760; x += 4) p.drag(x, 280 + 45 * Math.sin(x / 24));
    p.release();
    pass(p, 2.2);
    for (let i = 0; i < 3; i++) {
      const before = standing(p);
      expect(p.click(636, 280)).toBe(true);
      pass(p, 0.9);
      expect(standing(p)).toBeLessThan(before);
    }
    pass(p, 2);
    expect(standing(p)).toBe(0);
  });
  it("comes to rest: no frames between two small things", () => {
    for (const h of [wide, phone]) {
      const { p } = playOf(h);
      let still = 0;
      for (let i = 0; i < 40 * 60; i++) {
        p.step(1 / 60);
        if (!p.lively) still++;
      }
      expect(still).toBeGreaterThan(60);
    }
  });
});
