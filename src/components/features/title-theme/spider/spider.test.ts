import { describe, expect, it, vi } from "vitest";
import { createRng } from "../kit";
import { LEG, LEG_COUNT, SET_A, STAND } from "./anatomy";
import { chestOf, createAnimal, PANE, stepOnFeet, type Animal } from "./animal";
import { hangFrom, stepHang } from "./hang";
import { letterGround, planOrb } from "./layout";
import { solveLeg } from "./leg";
import { createMind, type Hand, type World } from "./mind";
import { stepStrand, throwStrand } from "./net";
import { onSpiral, spinOrb, stepOrb } from "./orb";
import { parseSpiderParams, SPIDER_DEFAULTS } from "./params";
import { axesOf, axesOnPane, dist, quatOf, slerp, toWorld, type V3 } from "./vec";

// Long simulations: seconds alone, more with every other test beside them.
vi.setConfig({ testTimeout: 30_000 });

const SIZE = 80;
const DT = 1 / 60;
const run = (a: Animal, speed: number, turn: number, frames: number, each?: () => void) => {
  for (let i = 0; i < frames; i++) {
    a.speed = speed * SIZE;
    a.turn = turn;
    stepOnFeet(a, DT, PANE);
    each?.();
  }
};
const makeWorld = (over: Partial<World> = {}): World => {
  const ink = { left: 48, top: 286, width: 499, height: 38 };
  return {
    size: SIZE, home: { x: 628, y: 260, heading: -1.95 },
    spots: [{ x: 500, y: 228 }, { x: 410, y: 228 }, { x: 650, y: 130 }, { x: 670, y: 390 }],
    blocked: (x, y) => x < 6 || x > 1434 || y < 66 || y > 534 || (x < 600 && y > 350),
    ground: PANE, floor: (x) => (x < 650 ? 356 : 536), orb: planOrb(ink, SIZE, 1440, false), gap: 4, ...over,
  };
};
const finite = (a: Animal) => [...a.c, a.heading, ...a.feet.flatMap((f) => f.at)].every(Number.isFinite);

describe("legs", () => {
  it("keep every segment's length and end on the foothold", () => {
    const a = createAnimal(SIZE, 0, 0, 0.7);
    const chest = chestOf(a);
    LEG.forEach((leg, i) => {
      const hip = toWorld(chest.at, chest.axes, leg.hip, SIZE);
      const s = solveLeg(hip, a.feet[i].at, chest.axes.u, leg.lengths, SIZE, 0, chest.axes.f);
      expect(s.short).toBe(0);
      expect(dist(s.at[5], a.feet[i].at)).toBeLessThan(0.01);
      leg.lengths.forEach((l, k) => expect(Math.abs(dist(s.at[k], s.at[k + 1]) - l * SIZE)).toBeLessThan(0.05 * SIZE));
      expect(s.at[1][2]).toBeGreaterThan(hip[2]);
    });
  });
  it("stay finite when the foot is out of reach or right under the hip", () => {
    for (const foot of [[900, 0, 0], [0, 0, -5], [0, 0, 0]] as V3[]) {
      const s = solveLeg([0, 0, 0], foot, [0, 0, 1], LEG[0].lengths, SIZE, 0.1, [1, 0, 0]);
      expect(s.at.flat().every(Number.isFinite)).toBe(true);
    }
  });
});

describe("gait", () => {
  it.each([[1.5, 0], [4, 1], [8, 0], [0, 5]])("never slides a planted foot (speed %s, turn %s)", (speed, turn) => {
    const a = createAnimal(SIZE, 0, 0, 0.3);
    let before = a.feet.map((f) => ({ at: f.at, down: f.swing < 0 }));
    run(a, speed, turn, 240, () => {
      a.feet.forEach((f, i) => {
        if (before[i].down && f.swing < 0) expect(dist(before[i].at, f.at)).toBe(0);
      });
      before = a.feet.map((f) => ({ at: f.at, down: f.swing < 0 }));
    });
  });
  it("always stands on at least three feet, and the two sets take turns", () => {
    const a = createAnimal(SIZE, 0, 0, 0);
    let [setA, setB] = [0, 0];
    run(a, 4, 0, 300, () => {
      const up = a.feet.map((f) => f.swing >= 0);
      expect(up.filter(Boolean).length).toBeLessThanOrEqual(5);
      const inA = up.filter((v, i) => v && SET_A.includes(i)).length;
      const inB = up.filter((v, i) => v && !SET_A.includes(i)).length;
      if (inA > inB) setA++;
      if (inB > inA) setB++;
    });
    expect(Math.min(setA, setB)).toBeGreaterThan(60);
  });
  it("keeps every foot within the leg's reach at a run", () => {
    const a = createAnimal(SIZE, 0, 0, 0);
    run(a, 8, 0.6, 300, () => {
      const chest = chestOf(a);
      LEG.forEach((leg, i) => {
        const reach = leg.lengths.reduce((s, l) => s + l, 0) * SIZE;
        expect(dist(toWorld(chest.at, chest.axes, leg.hip, SIZE), a.feet[i].at)).toBeLessThan(reach * 1.06);
      });
    });
  });
  it("comes to rest standing at its height", () => {
    const a = createAnimal(SIZE, 0, 0, 0);
    run(a, 6, 0, 60);
    run(a, 0, 0, 120);
    expect(a.feet.every((f) => f.swing < 0)).toBe(true);
    expect(a.c[2]).toBeCloseTo(STAND * SIZE, 0);
  });
});

describe("thread", () => {
  it("lets it down, bounces and holds it at its length", () => {
    const a = createAnimal(SIZE, 0, 0, -Math.PI / 2);
    const h = hangFrom(a, [0, 64, 0], [0, 64, 0]);
    h.goal = 160;
    let low = 0;
    for (let i = 0; i < 60 * 9; i++) {
      stepHang(h, DT, [0, 64, 0], 60);
      low = Math.min(low, h.m[1]);
    }
    const end = 64 - 160 - 0.8 * SIZE;
    expect(low).toBeLessThan(end - 14);
    expect(Math.abs(h.m[1] - end)).toBeLessThan(12);
    expect(Math.hypot(h.p[0] - h.m[0], h.p[1] - h.m[1])).toBeCloseTo(0.8 * SIZE, 0);
  });
  it("swings after a hand that moves off", () => {
    const h = hangFrom(createAnimal(SIZE, 0, -64, -Math.PI / 2), [0, 0, 0], [0, 0, 0]);
    h.goal = 90;
    for (let i = 0; i < 90; i++) stepHang(h, DT, [0, 0, 0], 60);
    let [far, x] = [0, 0];
    for (let i = 0; i < 90; i++) {
      x = Math.min(200, x + 12);
      stepHang(h, DT, [x, 0, 0], 60);
      far = Math.max(far, h.m[0]);
    }
    expect(far).toBeGreaterThan(215);
  });
});

describe("silk", () => {
  it("a line is gone in time", () => {
    const s = throwStrand({ x: 0, y: 0 }, { x: 200, y: 40 }, createRng(1), { life: 2 });
    let t = 0;
    while (stepStrand(s, DT, null) && t < 20) t += DT;
    expect(t).toBeGreaterThan(2);
    expect(t).toBeLessThan(5);
  });
  it("the web is spun from outside in, within its moorings, and comes apart", () => {
    const plan = planOrb({ left: 48, top: 286, width: 499, height: 38 }, SIZE, 1440, false);
    if (!plan) throw new Error("no room");
    const o = spinOrb(plan, 480, createRng(3));
    const r = (age: number) => {
      const p = onSpiral(o, age) ?? plan.hub;
      return Math.hypot(p.x - plan.hub.x, p.y - plan.hub.y);
    };
    expect(r(2.2)).toBeGreaterThan(r(o.spun - 0.1));
    const rnd = createRng(4);
    for (let t = 0; t < o.spun + 3; t += DT) stepOrb(o, DT, null, rnd);
    const xs = plan.moorings.map((m) => m.x);
    for (const k of o.net.knots) {
      expect(k.x).toBeGreaterThanOrEqual(Math.min(...xs) - 1);
      expect(k.x).toBeLessThanOrEqual(Math.max(...xs) + 1);
    }
    o.falling = 0;
    let t = 0;
    while (stepOrb(o, DT, null, rnd) && t < 9) t += DT;
    expect(t).toBeLessThan(4);
  });
  it("has no web where there is no room above the title", () => {
    expect(planOrb({ left: 20, top: 90, width: 300, height: 30 }, SIZE, 800, false)).toBeNull();
  });
});

describe("ground", () => {
  it("takes hold of a letter's edge near by, else of the glass where it is", () => {
    const alpha = new Uint8ClampedArray(20 * 10);
    for (let j = 2; j < 8; j++) for (let i = 5; i < 15; i++) alpha[j * 20 + i] = 255;
    const g = letterGround({ left: 100, top: 50, width: 20, height: 10 }, alpha, 20, 10, SIZE);
    expect(g.z(110, -55)).toBeGreaterThan(0);
    expect(g.z(101, -51)).toBe(0);
    const p = g.hold(103, -55, 6);
    expect(p.x).toBeCloseTo(105.5, 1);
    expect(g.hold(300, -55, 6)).toEqual({ x: 300, y: -55 });
  });
});

describe("mind", () => {
  it("survives long play of every kind, and every line and web is gone at the end", () => {
    const rnd = createRng(99);
    const m = createMind(makeWorld(), createRng(5));
    let hand = null as Hand | null;
    let [webs, hangs] = [0, 0];
    for (let i = 0; i < 60 * 150; i++) {
      if (rnd() < 0.02) hand = { x: 300 + rnd() * 600, y: 40 + rnd() * 480, vx: (rnd() - 0.5) * 2400, vy: (rnd() - 0.5) * 2400, ago: 0 };
      else if (hand) hand = { ...hand, vx: 0, vy: 0, ago: hand.ago + DT };
      if (rnd() < 0.004) hand = null;
      if (rnd() < 0.004) m.click(200 + rnd() * 700, 70 + rnd() * 450);
      if (rnd() < 0.003 && m.grip(m.animal.c[0], -m.animal.c[1])) {
        m.carry({ x: m.animal.c[0] + 30, y: -m.animal.c[1] - 40, vx: 200, vy: 0, ago: 0 });
        for (let k = 0; k < 20; k++) m.step(DT, hand);
        m.release(null);
      }
      m.step(i % 97 === 0 ? 0 : DT, hand);
      expect(finite(m.animal)).toBe(true);
      if (m.orb) webs++;
      if (m.hang) hangs++;
    }
    expect(webs).toBeGreaterThan(0);
    expect(hangs).toBeGreaterThan(0);
    for (let i = 0; i < 60 * 60; i++) m.step(DT, null);
    expect(m.strands.filter((s) => s.discs)).toHaveLength(0);
    expect(m.orb).toBeNull();
  });
  it("freezes before it runs or jumps", () => {
    const m = createMind(makeWorld(), createRng(2));
    for (let i = 0; i < 30; i++) m.step(DT, null);
    const at = [...m.animal.c];
    const hand: Hand = { x: 700, y: 180, vx: 0, vy: 0, ago: 0 };
    for (let i = 0; i < 22; i++) m.step(DT, hand);
    expect(Math.hypot(m.animal.c[0] - at[0], m.animal.c[1] - at[1])).toBeLessThan(2);
    let [threat, hung] = [0, false];
    for (let i = 0; i < 200; i++) {
      m.step(DT, { ...hand, ago: 1 });
      threat = Math.max(threat, m.animal.threat);
      hung ||= !!m.hang;
    }
    expect(threat).toBeGreaterThan(0.9);
    expect(hung).toBe(true);
  });
  it("moves by itself and its silk ages while the page's loop sleeps", () => {
    const m = createMind(makeWorld(), createRng(8));
    m.click(300, 150);
    let [t, slept, moves, was] = [0, 0, 0, true];
    while (t < 60) {
      if (slept) m.nap(slept);
      const live = m.step(slept ? 0 : DT, null);
      if (live && !was) moves++;
      was = live;
      slept = live ? 0 : Math.max(0.03, m.rest);
      t += live ? DT : slept;
    }
    expect(moves).toBeGreaterThan(4);
    expect(m.strands.filter((s) => s.discs)).toHaveLength(0);
  });
  it("sleeps between its own doings", () => {
    const m = createMind(makeWorld(), createRng(8));
    let asleep = 0;
    for (let i = 0; i < 60 * 40; i++) if (!m.step(DT, null)) asleep++;
    expect(asleep / (60 * 40)).toBeGreaterThan(0.25);
  });
});

it("turns between two poses the short way and stays a rotation", () => {
  const x = axesOf(slerp(quatOf(axesOnPane(3)), quatOf(axesOnPane(-3)), 0.5));
  expect(Math.abs(Math.atan2(x.f[1], x.f[0]))).toBeCloseTo(Math.PI, 3);
  expect(x.u[2]).toBeCloseTo(1, 5);
});
it("reads its two numbers and keeps them in range", () => {
  expect(parseSpiderParams({})).toEqual(SPIDER_DEFAULTS);
  expect(parseSpiderParams({ size: 9 }).size).toBe(1.5);
  expect(LEG).toHaveLength(LEG_COUNT);
});
