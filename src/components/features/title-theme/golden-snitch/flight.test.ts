import { describe, expect, it } from "vitest";
import {
  CAUGHT_MS,
  createFlight,
  createRng,
  evade,
  pickAnchor,
  stepFlight,
  tryCatch,
  type Anchor,
  type Flight,
  type Scene,
} from "./flight";
import { anchorGrid, boxDistance } from "./layout";
import { catchBeats } from "./draw";
import { moodTraits } from "./params";

const anchors: Anchor[] = [];
for (let y = 100; y <= 500; y += 40) for (let x = 60; x <= 1380; x += 40) anchors.push({ x, y, weight: 1 });
const scene: Scene = { width: 1440, height: 640, anchors, logo: { left: 60, top: 200, width: 500, height: 160 }, radius: 15 };
const traits = moodTraits(0);
const DT = 1 / 60;

/** Runs the flight for `ms` of simulated time, from `now`. Returns the new time. */
function run(f: Flight, now: number, ms: number, seed = 1, pointer: Parameters<typeof stepFlight>[6] = null): number {
  const rng = createRng(seed);
  let t = now;
  for (let i = 0; i < ms / (DT * 1000); i++) {
    t += DT * 1000;
    stepFlight(f, DT, t, scene, rng, traits, pointer);
  }
  return t;
}

function hovering(seed = 3): { f: Flight; t: number } {
  const rng = createRng(seed);
  const f = createFlight(0, 0, rng);
  let t = 0;
  for (let i = 0; i < 2000 && f.mode !== "hover"; i++) {
    t += DT * 1000;
    stepFlight(f, DT, t, scene, rng, traits, null);
  }
  return { f, t };
}

describe("createRng", () => {
  it("replays the same sequence for the same seed", () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    const c = createRng(7)();
    expect(c).toBeGreaterThanOrEqual(0);
    expect(c).toBeLessThan(1);
  });
});

describe("pickAnchor", () => {
  it("prefers spots away from what it flees", () => {
    const rng = createRng(5);
    const from = { x: 700, y: 300 };
    let near = 0;
    for (let i = 0; i < 200; i++) {
      const a = pickAnchor(rng, anchors, from, 100, 900, from);
      if (a && Math.hypot(a.x - from.x, a.y - from.y) < 180) near++;
    }
    expect(near).toBeLessThan(10);
  });
  it("returns null with no anchors", () => {
    expect(pickAnchor(createRng(1), [], { x: 0, y: 0 }, 0, 100)).toBeNull();
  });
});

describe("stepFlight", () => {
  it("stays away until its first appearance, then flies in and settles into a hover", () => {
    const rng = createRng(9);
    const f = createFlight(0, 1000, rng);
    stepFlight(f, DT, 500, scene, rng, traits, null);
    expect(f.mode).toBe("away");
    const t = run(f, 1000, 1500, 9);
    expect(["dart", "hover"]).toContain(f.mode);
    run(f, t, 1500, 10);
    expect(f.x).toBeGreaterThan(0);
    expect(f.x).toBeLessThan(scene.width);
  });

  it("flees a pointer that comes near (after a short reaction)", () => {
    const { f, t } = hovering();
    const start = { x: f.x, y: f.y };
    const pointer = { x: f.x - 40, y: f.y, movedAt: t };
    const rng = createRng(11);
    let now = t;
    for (let i = 0; i < 30; i++) {
      now += DT * 1000;
      pointer.movedAt = now;
      stepFlight(f, DT, now, scene, rng, traits, pointer);
    }
    // With full stamina it always runs (chance 1 when fatigue is 0).
    expect(Math.hypot(f.x - start.x, f.y - start.y)).toBeGreaterThan(30);
    expect(f.fatigue).toBeGreaterThan(0);
  });

  it("can be caught on the body while hovering, and not when the click misses", () => {
    const { f, t } = hovering(4);
    expect(tryCatch(f, t, f.x + 80, f.y, 15, 12)).toBe(false);
    expect(tryCatch(f, t, f.x + 5, f.y - 4, 15, 12)).toBe(true);
    expect(f.mode).toBe("caught");
  });

  it("cannot be caught while streaking past", () => {
    const { f, t } = hovering(6);
    f.vx = 2000;
    expect(tryCatch(f, t, f.x, f.y, 15, 12)).toBe(false);
  });

  it("holds still when caught, then flies off the hero after the reward", () => {
    const { f, t } = hovering(8);
    tryCatch(f, t, f.x, f.y, 15, 12);
    const at = { x: f.x, y: f.y };
    let now = run(f, t, 1500, 12);
    expect(f.mode).toBe("caught");
    expect(Math.hypot(f.x - at.x, f.y - at.y)).toBeLessThan(6);
    now = run(f, now, CAUGHT_MS - 1500 + 100, 13);
    expect(f.mode).not.toBe("caught");
    // It leaves the hero, and comes back a moment later.
    const rng = createRng(14);
    const seen = new Set<string>();
    for (let i = 0; i < 360; i++) {
      now += DT * 1000;
      stepFlight(f, DT, now, scene, rng, traits, null);
      seen.add(f.mode);
    }
    expect(seen.has("away")).toBe(true);
  });

  it("an evade from a click jinks away from it", () => {
    const { f, t } = hovering(10);
    const click = { x: f.x + 30, y: f.y };
    evade(f, t, scene, createRng(2), click);
    run(f, t, 400, 15);
    expect(f.x).toBeLessThan(click.x);
  });
});

describe("anchorGrid", () => {
  it("keeps clear of text, the logo and the picture's subject", () => {
    const blocked = [{ left: 60, top: 400, width: 300, height: 40 }];
    const logo = { left: 60, top: 150, width: 500, height: 160 };
    const subject = { x: 1100, y: 300, r: 150 };
    const grid = anchorGrid(1440, 640, blocked, subject, logo, false);
    expect(grid.length).toBeGreaterThan(50);
    for (const a of grid) {
      expect(boxDistance(a.x, a.y, logo)).toBeGreaterThanOrEqual(52);
      expect(Math.hypot(a.x - subject.x, a.y - subject.y)).toBeGreaterThanOrEqual(150);
      expect(boxDistance(a.x, a.y, blocked[0])).toBeGreaterThan(0);
      expect(a.y).toBeGreaterThanOrEqual(92); // under the desktop navbar
    }
    // Beside the title weighs more than far away.
    const near = grid.find((a) => boxDistance(a.x, a.y, logo) < 120);
    const far = grid.find((a) => boxDistance(a.x, a.y, logo) > 400);
    expect(near?.weight ?? 0).toBeGreaterThan(far?.weight ?? Infinity);
  });
});

describe("anchorGrid (phone)", () => {
  it("holds most of its weight beside and just above the logo, clear of the letters by a wingspan", () => {
    const logo = { left: 105, top: 187, width: 180, height: 80 };
    const subject = { x: 195, y: 110, r: 78 };
    // The text block under the logo (tagline, badges, rating, Watch row), as on beta.
    const text = [
      { left: 18, top: 277, width: 354, height: 40 },
      { left: 95, top: 325, width: 200, height: 24 },
      { left: 38, top: 357, width: 314, height: 32 },
      { left: 66, top: 397, width: 258, height: 42 },
    ];
    const grid = anchorGrid(390, 444, text, subject, logo, true);
    let near = 0;
    let total = 0;
    for (const a of grid) {
      const d = boxDistance(a.x, a.y, logo);
      expect(d).toBeGreaterThanOrEqual(40);
      total += a.weight;
      if (d < 110 && a.y <= logo.top + logo.height) near += a.weight;
    }
    expect(near / total).toBeGreaterThan(0.5);
  });
});

describe("catchBeats", () => {
  it("flashes, folds, opens, then closes again before it flies off", () => {
    expect(catchBeats(0).flash).toBe(1);
    expect(catchBeats(500).fold).toBe(1);
    expect(catchBeats(2000).lid).toBe(1);
    expect(catchBeats(2000).words).toBeGreaterThan(0.9);
    expect(catchBeats(3600).lid).toBe(0);
    expect(catchBeats(CAUGHT_MS).fold).toBe(0);
  });
});
