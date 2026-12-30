import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { createCable, hookOn, letGo, lowest, nearest, pull, shove, stepCable } from "./cables";
import { beamOf, createTorch, opening, OPENING_S, stepTorch } from "./hand";
import { hallDepth, layScene, PICTURE, seen, torchFrom, type Measured } from "./layout";
import { DARK_S, darkness, failing, LAMP_S } from "./story";
import { fling, gather, MOST_DROPS, stepDrops, type Drop } from "./water";

const view = (x: number, y: number, width: number) => ({ x, y, scale: width / PICTURE.width, crop: [0, 0, 1, 1] as [number, number, number, number] });
const desk: Measured = { view: view(480, 0, 960), width: 1440, height: 540, phone: false, logo: { left: 48, top: 282, width: 496, height: 54 }, rows: [{ left: 48, top: 368, width: 561, height: 23 }] };
const phone: Measured = { view: view(0, 0, 390), width: 390, height: 404, phone: true, logo: { left: 65, top: 187, width: 260, height: 28 }, rows: [] };
const step = 1 / 60;

describe("layout", () => {
  it("rests the light above the title, inside the hero", () => {
    for (const m of [desk, phone]) {
      const s = layScene(m);
      expect(s.rest.x).toBeGreaterThan(0);
      expect(s.rest.x).toBeLessThan(m.width);
      expect(s.rest.y).toBeLessThan(m.logo?.top ?? 0);
      expect(s.rest.y).toBeGreaterThan(0);
    }
  });
  it("keeps the wheel and every cable off the title and the words", () => {
    const s = layScene(desk);
    expect(s.wheel && s.wheel.at.x - s.wheel.r).toBeGreaterThan(544);
    expect(layScene(phone).wheel).toBeNull();
    for (const c of s.cables.map(createCable)) for (const n of c.nodes) expect(n.x < 550 && n.y > 282 - 20).toBe(false);
  });
  it("lets steam off inside the window where our own valve is cut off", () => {
    const s = layScene({ ...desk, view: view(-330, 0, 1150), width: 820, height: 660, logo: { left: 34, top: 420, width: 496, height: 54 } });
    for (const p of [...s.vents.map((v) => v.at), s.rest]) {
      expect(p.x).toBeGreaterThan(20);
      expect(p.x).toBeLessThan(820);
    }
  });
  it("runs everything into the still's vanishing point", () => {
    const { room } = layScene(desk);
    const far = seen(room, { x: -1, y: -0.4, z: 900 });
    expect(Math.hypot(far.x - room.vx, far.y - room.vy)).toBeLessThan(2);
    expect(hallDepth({ x: -1, y: 0, z: 1 })).toBeCloseTo(1);
  });
});

describe("the torch", () => {
  it("starts at once, arrives soon and comes to rest", () => {
    const t = createTorch({ x: 100, y: 100 });
    stepTorch(t, { x: 900, y: 300 }, 0, step);
    expect(t.at.x).toBeGreaterThan(104);
    let n = 1;
    while (stepTorch(t, { x: 900, y: 300 }, 0, step) && n < 600) n++;
    expect(n).toBeLessThan(90);
    expect(t.at).toEqual({ x: 900, y: 300 });
  });
  it("points at the wall where the hand is", () => {
    const s = layScene(desk);
    const t = createTorch({ x: 300, y: 150 });
    const b = beamOf(t, s, 0);
    const far = t.depth;
    const to = { x: ((300 - s.room.vx) / s.room.f) * far, y: ((s.room.vy - 150) / s.room.f) * far, z: far };
    const from = torchFrom(to, s.room, s.hero);
    const l = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    expect(b.aim[0]).toBeCloseTo((to.x - from.x) / l);
    expect(b.width).toBeGreaterThan(0);
  });
  it("ends its first look round where it rests", () => {
    const s = layScene(desk);
    expect(opening(0, s).power).toBe(0);
    expect(opening(OPENING_S, s).at.x).toBeCloseTo(s.rest.x);
  });
});

describe("cables", () => {
  const make = () => createCable(layScene(desk).cables[0]);
  it("hangs still until something pushes it, then calms down", () => {
    const c = make();
    expect(stepCable(c, step)).toBe(false);
    const low = lowest(c);
    shove(c, low.x, low.y, 500, 0, 120);
    let n = 0;
    while (stepCable(c, step) && n < 1800) n++;
    expect(n).toBeGreaterThan(20);
    expect(n).toBeLessThan(1200);
  });
  it("is caught by a fast stroke right across it, follows, and slips off at its end", () => {
    const c = make();
    const low = lowest(c);
    const hit = nearest(c, { x: low.x - 200, y: low.y - 8 }, { x: low.x + 200, y: low.y - 8 });
    expect(hit.far).toBeLessThan(14);
    hookOn(c, hit.node);
    expect(pull(c, { x: low.x + 60, y: low.y + 50 }, step)).toBe(true);
    expect(pull(c, { x: low.x + 20, y: low.y + 900 }, step)).toBe(false);
    letGo(c);
    expect(c.hook).toBe(-1);
    expect(c.nodes[hit.node].pin).toBe(false);
  });
});

describe("water", () => {
  it("swells, falls, breaks and is gone, and never grows without end", () => {
    const rng = createRng(3);
    const drops: Drop[] = [];
    const from = () => ({ x: 10, y: 10 });
    gather(drops, rng, from, 300, 2.4);
    gather(drops, rng, from, 300, 2.4);
    expect(drops).toHaveLength(1);
    let n = 0;
    while (stepDrops(drops, step, rng, 540) && n < 1000) n++;
    expect(n).toBeLessThan(400);
    for (let i = 0; i < 40; i++) fling(drops, rng, 0, 0, 100, -50, 9, 2, 300);
    expect(drops.length).toBeLessThanOrEqual(MOST_DROPS);
  });
});

describe("what the lights do", () => {
  /** How often a curve starts to rise by more than a tenth, at most, in any second. */
  const rises = (f: (t: number) => number, until: number) => {
    const at: number[] = [];
    let [low, up] = [f(0), false];
    for (let t = 0; t < until; t += 0.02) {
      const v = f(t);
      if (!up && v > low + 0.1) {
        at.push(t);
        up = true;
      }
      if (up && v < f(t - 0.02)) [low, up] = [v, false];
      if (!up) low = Math.min(low, v);
    }
    return Math.max(0, ...at.map((a) => at.filter((b) => b >= a && b < a + 1).length));
  };
  it("never brightens more than twice in a second", () => {
    expect(rises(failing, LAMP_S)).toBeLessThanOrEqual(2);
    expect(rises((t) => darkness(t).torch, DARK_S)).toBeLessThanOrEqual(2);
    expect(rises((t) => darkness(t).breath[1], DARK_S)).toBeLessThanOrEqual(2);
  });
  it("goes dark in silence before it breathes, and ends as it began", () => {
    expect(darkness(1.6).torch).toBeCloseTo(0);
    expect(darkness(1.6).breath[0]).toBe(0);
    expect(darkness(6).breath[0]).toBeCloseTo(1);
    const end = darkness(DARK_S - 0.001);
    expect([end.torch, end.cold, end.lamp, end.breath[0]].map((v) => Math.round(v * 100) / 100)).toEqual([1, 1, 1, 0]);
  });
});
