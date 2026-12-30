import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { depthOf, DRYING, frontOf, lifeOf, mistOf, type Breath } from "./breath";
import { createFinger } from "./finger";
import { bakeKeep, composeGlass, FIGURE, onPane, onText, quietAt, restingMist, SHAPE, type GlassScene } from "./layout";
import { lettersFrom } from "./letters";
import { BREATH_GLASS_DEFAULTS, parseBreathGlassParams } from "./params";
import { clickBreaths, firstBreath, RAIN, rainAt, softBreath, strokeAt, strokePoints } from "./story";
import { CLING, createWater, runSpeed, type Track, type World } from "./water";

const desk = composeGlass({
  w: 1440, h: 540, phone: false, picture: { x: 480, y: 0, w: 960, h: 540 },
  ink: { left: 48, top: 267, width: 500, height: 35 }, quiet: { left: 48, top: 334, width: 545, height: 175 },
});
const phone = composeGlass({
  w: 390, h: 406, phone: true, picture: { x: 0, y: 0, w: 390, h: 219 },
  ink: { left: 33, top: 187, width: 325, height: 23 }, quiet: { left: 16, top: 222, width: 358, height: 170 },
});
const tablet = composeGlass({
  w: 820, h: 708, phone: false, picture: { x: -400, y: 0, w: 1259, h: 708 },
  ink: { left: 32, top: 452, width: 500, height: 35 }, quiet: { left: 32, top: 510, width: 545, height: 175 },
});
const open: World = { width: 400, bottom: 500, ink: () => false, quiet: () => 0, mist: () => 0.6 };
const inside = (s: GlassScene, p: { x: number; y: number }) => p.x > 0 && p.x < s.w && p.y > 0 && p.y < s.h;

describe("where things are", () => {
  it("shows the shape and the figure at every width, the figure clear of the letters", () => {
    for (const s of [desk, phone, tablet]) {
      const [shape, figure] = [onPane(s, SHAPE.u, SHAPE.v), onPane(s, FIGURE.u, FIGURE.v)];
      expect(inside(s, shape) && inside(s, figure)).toBe(true);
      const ink = s.ink;
      if (ink) expect(figure.x > ink.left + ink.width || onPane(s, 0, 0.96).y <= ink.top).toBe(true);
    }
    expect([desk.over, phone.over, tablet.over]).toEqual([false, true, true]);
  });
  it("is misty at the frame, thin over what is to be seen, dry on the text", () => {
    const figure = onPane(desk, FIGURE.u, FIGURE.v);
    expect(restingMist(desk, 1436, 6)).toBeGreaterThan(0.6);
    expect(restingMist(desk, figure.x, figure.y)).toBeLessThan(0.12);
    expect(quietAt(desk, 200, 400)).toBe(1);
    expect(quietAt(desk, 900, 200)).toBe(0);
    expect([onText(desk, 200, 400), onText(desk, 640, 300), onText(desk, 300, 285)]).toEqual([true, false, false]);
    expect(restingMist(desk, 200, 400)).toBeLessThan(0.07);
  });
  it("bakes the same into the map", () => {
    const keep = bakeKeep(phone, 6, () => 0.5);
    expect(keep.data).toHaveLength(keep.w * keep.h * 4);
    expect(keep.data[0]).toBe(127);
  });
  it("knows its letters", () => {
    const alpha = new Uint8Array(40 * 10);
    for (let y = 0; y < 10; y++) for (let x = 10; x < 16; x++) alpha[y * 40 + x] = 255;
    const l = lettersFrom(alpha, 40, 10, { left: 100, top: 50, width: 40, height: 10 });
    expect(l.at(112, 55)).toBe(true);
    expect(l.at(125, 55)).toBe(false);
    expect(l.near(113, 55)).toBeGreaterThan(l.near(128, 55));
    expect(l.near(300, 55)).toBe(0);
  });
});

describe("breath", () => {
  const b: Breath = { x: 100, y: 100, r: 100, force: 1.8, rise: 2, age: 0, seed: 1 };
  it("spreads from its middle, faster first", () => {
    const front = [0, 0.5, 1, 1.5, 2].map((age) => frontOf({ age, rise: 2 }));
    expect(front[0]).toBe(0);
    for (let i = 1; i < front.length; i++) expect(front[i]).toBeGreaterThan(front[i - 1]);
    expect(front[1] - front[0]).toBeGreaterThan(front[4] - front[3]);
  });
  it("draws back from its rim and is gone in the end", () => {
    expect(depthOf(0, 1.8)).toBeCloseTo(1.8);
    const later = { ...b, age: 2 + 0.6 / DRYING };
    expect(mistOf(later, 100, 100)).toBe(1);
    expect(mistOf(later, 185, 100)).toBe(0);
    expect(mistOf({ ...b, age: lifeOf(b) + 0.01 }, 100, 100)).toBe(0);
  });
});

describe("water", () => {
  it("clings while it is small and runs faster the bigger it is", () => {
    expect(runSpeed(CLING)).toBe(0);
    expect(runSpeed(6)).toBeGreaterThan(runSpeed(4));
  });
  it("swells, lets go, runs down, wipes its way, leaves beads and takes others in", () => {
    const water = createWater(createRng(4));
    water.gather(200, 40, 6);
    for (let y = 80; y < 480; y += 12) water.bead(200 + (y % 5) - 2, y, 1.5);
    const tracks: Track[] = [];
    let left = 0;
    for (let i = 0; i < 1200 && (water.alive || i === 0); i++) {
      water.step(1 / 60, open, tracks);
      left = Math.max(left, water.drops.filter((d) => d.mode === "still" && d.age < 0.1).length);
    }
    expect(tracks.length).toBeGreaterThan(50);
    expect(tracks[tracks.length - 1].y1).toBeGreaterThan(200);
    expect(new Set(tracks.map((t) => Math.round(t.x1))).size).toBeGreaterThan(4);
    expect(left).toBeGreaterThan(0);
  });
  it("goes round a letter and never over it", () => {
    const wall: World = { ...open, ink: (x, y) => x > 150 && x < 210 && y > 150 && y < 170 };
    const water = createWater(createRng(9));
    water.gather(190, 60, 8);
    const tracks: Track[] = [];
    for (let i = 0; i < 2400; i++) water.step(1 / 60, wall, tracks);
    const crossed = tracks.filter((t) => t.y1 > 154 && t.y1 < 168 && t.x1 > 154 && t.x1 < 206);
    expect(tracks.some((t) => t.y1 > 175)).toBe(true);
    expect(crossed.length).toBe(0);
  });
  it("stops before the text and never grows without end", () => {
    const water = createWater(createRng(2));
    const calm: World = { ...open, quiet: (_, y) => (y > 200 ? 1 : 0) };
    for (let i = 0; i < 700; i++) water.bead((i * 37) % 400, (i * 61) % 180, 1);
    water.gather(200, 60, 7);
    for (let i = 0; i < 1500; i++) water.step(1 / 60, calm, []);
    expect(water.drops.length).toBeLessThanOrEqual(460);
    expect(Math.max(...water.drops.map((d) => d.y))).toBeLessThan(215);
    expect(Math.max(...water.drops.map((d) => d.r))).toBeLessThanOrEqual(9.5);
  });
  it("dries where no mist is", () => {
    const water = createWater(createRng(2));
    water.bead(10, 10, 2);
    for (let i = 0; i < 40; i++) water.dry(2, { ...open, mist: () => 0 });
    expect(water.drops).toHaveLength(0);
  });
});

describe("a finger", () => {
  const draw = (wet: number, world: World) => {
    const water = createWater(createRng(5));
    const f = createFinger(createRng(6), 12, wet);
    const out: Track[] = [];
    f.down(50, 100);
    for (let x = 60; x <= 350; x += 10) f.move(x, 100 + x / 10, world, water, out);
    f.up(world, water);
    return { water, f, out };
  };
  it("wipes all of its way and pushes water aside", () => {
    const { water, f, out } = draw(1, open);
    expect(out[0].x0).toBe(50);
    expect(out[out.length - 1].x1).toBe(350);
    for (let i = 1; i < out.length; i++) expect(out[i].x0).toBe(out[i - 1].x1);
    expect(water.drops.length).toBeGreaterThan(8);
    expect(water.drops.some((d) => d.mode === "swell")).toBe(true);
    expect(f.marks.length).toBeGreaterThan(10);
  });
  it("moves no water on dry glass", () => {
    expect(draw(1, { ...open, mist: () => 0 }).water.drops).toHaveLength(0);
  });
});

describe("what happens", () => {
  it("draws one open line of its own, beside or above the letters", () => {
    for (const s of [desk, phone, tablet]) {
      for (const second of [false, true]) {
        const p = strokePoints(s, second);
        const [a, z] = [strokeAt(p, 0), strokeAt(p, 1)];
        expect(a.x).toBeCloseTo(p[0].x);
        expect(z.y).toBeCloseTo(p[3].y);
        // Never closed.
        expect(Math.hypot(a.x - z.x, a.y - z.y)).toBeGreaterThan(s.view.w * 0.25);
        for (let t = 0; t <= 1; t += 0.05) expect(inside(s, strokeAt(p, t))).toBe(true);
      }
    }
  });
  it("breathes on the pane, near the title", () => {
    const rng = createRng(1);
    for (const s of [desk, phone, tablet]) for (let i = 0; i < 20; i++) expect(inside(s, softBreath(s, rng))).toBe(true);
    expect(firstBreath(desk, 1).r).toBeGreaterThan(desk.breath);
  });
  it("has a second go unlike the first", () => {
    const rng = createRng(1);
    expect(clickBreaths(desk, 700, 200, 1, rng)).toHaveLength(1);
    expect(clickBreaths(desk, 700, 200, 2, rng)).toHaveLength(2);
    expect(clickBreaths(desk, 700, 200, 4, rng)).toHaveLength(1);
  });
  it("lets the sheet fall over the whole pane once, and the fog thin slowly", () => {
    expect(rainAt(-1, 540)).toMatchObject({ film: 0, deep: 0, live: 1 });
    let last = rainAt(RAIN.fall, 540).front;
    for (let t = RAIN.fall; t < RAIN.fallen; t += 0.1) {
      const now = rainAt(t, 540);
      expect(now.front).toBeGreaterThanOrEqual(last);
      last = now.front;
    }
    expect(rainAt(RAIN.fallen, 540).front - rainAt(RAIN.fallen, 540).tongue * 0.7).toBeGreaterThan(540);
    expect(rainAt(RAIN.clean, 540)).toMatchObject({ film: 0, deep: 1 });
    expect(rainAt(RAIN.end, 540)).toMatchObject({ deep: 0, live: 1 });
  });
  it("takes only sane settings", () => {
    expect(parseBreathGlassParams(undefined)).toEqual(BREATH_GLASS_DEFAULTS);
  });
});
