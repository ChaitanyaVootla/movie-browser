import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { FACES, glassBox, sceneOf, type Hero } from "./layout";
import { BOIL, boilAt, busy, createPlay, drag, go, letGo, press, quietFor, stepPlay, type Play } from "./play";
import { HEIGHT, LEVEL, inner, seen } from "./shape";
import { createHeap, left, throwTo } from "./tablets";
import { GRAVITY } from "./beads.glsl";
import { parseFizzGlassParams } from "./params";

const setup = { side: -1 as const, room: 3, reach: [-1.5, 1.5] as [number, number], phone: false, every: 19 };
const run = (p: Play, seconds: number, each?: () => void) => {
  for (let i = 0; i < seconds * 60; i++) {
    stepPlay(p, 1 / 60);
    each?.();
  }
};
const started = (seed = 3) => Object.assign(createPlay(setup, seed), { started: true, nextStir: 1e6 });

const desk = (width: number, height: number, photo: Hero["photo"], top: number): Hero => ({
  width, height, phone: false, photo, ink: { left: 48, top, width: 500, height: 107 },
  rows: [{ left: 48, top: top + 139, width: 385, height: 23 }, { left: 48, top: top + 205, width: 314, height: 32 }, { left: 48, top: top + 249, width: 281, height: 42 }],
});
const HEROES: Record<string, Hero> = {
  1920: desk(1920, 648, { left: 768, top: 0, width: 1152, height: 648 }, 325),
  1440: desk(1440, 540, { left: 480, top: 0, width: 960, height: 540 }, 217),
  1280: desk(1280, 480, { left: 427, top: 0, width: 853, height: 480 }, 157),
  1024: desk(1024, 480, { left: 171, top: 0, width: 853, height: 480 }, 157),
  820: { ...desk(820, 708, { left: -439, top: 0, width: 1259, height: 708 }, 401) },
  768: { ...desk(768, 614, { left: -324, top: 0, width: 1092, height: 614 }, 308) },
  390: { width: 390, height: 424, phone: true, ink: { left: 65, top: 187, width: 260, height: 56 }, rows: [{ left: 60, top: 255, width: 270, height: 20 }], photo: { left: 0, top: 0, width: 390, height: 219 } },
};

describe("fizz-glass layout", () => {
  it.each(Object.keys(HEROES))("at %s the glass stands clear of title, lines and faces", (key) => {
    const hero = HEROES[key];
    const l = sceneOf(hero);
    expect(l).not.toBeNull();
    if (!l) return;
    const b = glassBox(l);
    const over = (r: { left: number; top: number; width: number; height: number }) => b.left < r.left + r.width && r.left < b.left + b.width && b.top < r.top + r.height && r.top < b.top + b.height;
    expect(over(hero.ink)).toBe(false);
    for (const row of hero.rows) expect(over(row)).toBe(false);
    for (const f of FACES) expect(over({ left: l.photo.left + (f.x - f.rx) * l.photo.width, top: l.photo.top + (f.y - f.ry) * l.photo.height, width: 2 * f.rx * l.photo.width, height: 2 * f.ry * l.photo.height })).toBe(false);
    expect(b.top).toBeGreaterThan(0);
    expect(b.left).toBeGreaterThanOrEqual(0);
    expect(b.height).toBeGreaterThan(120);
    // The last face stays in sight.
    expect(l.photo.left + (FACES[2].x + FACES[2].rx) * l.photo.width).toBeLessThanOrEqual(l.width);
  });
  it("gives up without a title or a still", () => {
    expect(sceneOf({ ...HEROES[1440], ink: { left: 0, top: 0, width: 20, height: 5 } })).toBeNull();
  });
});

describe("fizz-glass shape", () => {
  it("keeps the plane of the picture at scale one and lets near things look larger", () => {
    expect(seen(1, 0, 0)).toEqual([1, 0]);
    expect(seen(1, 0, 1)[0]).toBeGreaterThan(1);
    expect(inner(LEVEL)).toBeLessThan(inner(HEIGHT));
  });
});

describe("fizz-glass tablets", () => {
  it("lie beside the glass and within their room", () => {
    for (const t of createHeap(1, createRng(1), 2.4)) {
      expect(t.p[0]).toBeGreaterThan(1.3);
      expect(t.p[0] + t.r).toBeLessThan(2.45);
    }
  });
  it("are thrown so that they arrive", () => {
    const v = throwTo([-2, 0, 0], [0.1, LEVEL, 0.2], 1.1);
    expect(v[1] * 1.1 - (GRAVITY * 1.1 ** 2) / 2).toBeCloseTo(LEVEL);
    expect(-2 + v[0] * 1.1).toBeCloseTo(0.1);
  });
});

describe("fizz-glass play", () => {
  it("drops the first tablet by itself, then comes to rest", () => {
    const p = createPlay(setup, 5);
    run(p, 3.2);
    expect(p.tablets.filter((t) => t.mode === "water")).toHaveLength(1);
    run(p, 20);
    expect(p.tablets.filter((t) => t.mode === "gone")).toHaveLength(1);
    let rest = false;
    run(p, 40, () => (rest ||= !busy(p)));
    expect(rest).toBe(true);
    expect(quietFor(p)).toBeGreaterThan(0);
  });
  it("keeps a sinking tablet inside the glass", () => {
    const p = started();
    go(p);
    run(p, 11, () => {
      for (const t of p.tablets) if (t.mode === "water") expect(Math.hypot(t.p[0], t.p[2])).toBeLessThan(inner(Math.max(0, t.p[1])));
    });
    expect(p.tablets.every((t) => left(t) >= 0)).toBe(true);
  });
  it("sends one, then two, then all; it boils over once, leaves the ring and a new heap", () => {
    const p = started();
    go(p);
    run(p, 1);
    expect(p.tablets.filter((t) => t.mode !== "lie")).toHaveLength(1);
    run(p, 12);
    go(p);
    run(p, 1);
    expect(p.tablets.filter((t) => t.mode === "air" || t.mode === "ready" || t.mode === "water")).toHaveLength(2);
    run(p, 12);
    go(p);
    expect(p.tablets.every((t) => t.mode !== "lie")).toBe(true);
    let most = 0;
    run(p, BOIL + 3, () => (most = Math.max(most, p.head)));
    expect(most).toBeGreaterThan(0.8);
    expect(p.ring).toBe(1);
    run(p, 8);
    expect(p.tablets.every((t) => t.mode === "lie")).toBe(true);
    expect(p.goes).toBe(3);
  });
  it("swings the water against the hand, keeps the glass in reach and brings it home", () => {
    const p = started();
    press(p, 0, 0);
    drag(p, 1.2, 0);
    let low = 0;
    run(p, 0.25, () => (low = Math.min(low, p.swing.x)));
    expect(low).toBeLessThan(-0.15);
    drag(p, 30, 0);
    run(p, 1.5);
    expect(p.x.x).toBeLessThan(setup.reach[1] + 0.4);
    expect(p.lift.x).toBeGreaterThan(0.2);
    letGo(p, 0);
    run(p, 9);
    expect(Math.abs(p.x.x)).toBeLessThan(0.01);
    expect(p.lift.x).toBe(0);
  });
  it("spills when it is shaken hard, and only a little is lost", () => {
    const p = started();
    const before = p.beads.next;
    press(p, 0, 0);
    for (let i = 0; i < 12; i++) {
      drag(p, i % 2 ? 1.5 : -1.5, 0);
      run(p, 0.17);
    }
    expect(p.beads.next).not.toBe(before);
    expect(p.level).toBeGreaterThan(LEVEL - 0.4);
  });
  it("boils up and dies down without a jump", () => {
    let was = boilAt(0);
    for (let t = 0; t <= BOIL; t += 1 / 60) {
      const b = boilAt(t);
      expect(Math.abs(b.over - was.over)).toBeLessThan(0.06);
      expect(Math.abs(b.head - was.head)).toBeLessThan(0.06);
      was = b;
    }
    expect(boilAt(BOIL).over).toBeLessThan(0.01);
    expect(boilAt(-1).head).toBe(0);
  });
});

it("clamps its params", () => {
  expect(parseFizzGlassParams({ every: 1 }).every).toBe(8);
  expect(parseFizzGlassParams(undefined).every).toBe(19);
});
