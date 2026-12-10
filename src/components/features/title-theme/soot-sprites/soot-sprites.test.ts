import { describe, expect, it } from "vitest";
import { composeStill, makeCrowd, makeWorld, movingCount, rng, stepWorld, throwCandy, tireOne, type World } from "./crowd";
import { advanceGait, bodyX, feet, gaitDone, makeGait } from "./gait";
import { buildLedge, flatLedge, groundAt, MIN_COVER, type Ledge } from "./ledge";
import { crowdFor, parseSootParams, SOOT_DEFAULTS } from "./params";

/** RGBA bitmap with opaque rectangles (x, y, w, h). */
function bitmap(w: number, h: number, rects: [number, number, number, number][]): Uint8ClampedArray {
  const d = new Uint8ClampedArray(w * h * 4);
  for (const [rx, ry, rw, rh] of rects) {
    for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) d[(y * w + x) * 4 + 3] = 255;
  }
  return d;
}

/** A two-line "logo": six solid letters on top (with a 3px and a 2px gap), a second line below. */
function logoLedge(size = 30): Ledge {
  const w = 500;
  const h = 160;
  const top: [number, number, number, number][] = [];
  for (let k = 0; k < 6; k++) top.push([10 + k * 80, 8, 76, 64]);
  const second: [number, number, number, number] = [120, 90, 260, 60];
  const ledge = buildLedge(bitmap(w, h, [...top, second]), w, h, size);
  if (!ledge) throw new Error("no ledge");
  return ledge;
}

describe("parseSootParams", () => {
  it("defaults, clamps and never throws", () => {
    expect(parseSootParams(undefined)).toEqual(SOOT_DEFAULTS);
    expect(parseSootParams({ count: 99, carriers: -3, size: "2", shy: "x", seed: 5 })).toEqual({ count: 9, carriers: 0, size: 1.4, shy: 1, seed: 5 });
    expect(parseSootParams({ count: 3, carriers: 4 }).carriers).toBe(2);
  });
  it("phones take at most 4 sprites and 2 carriers", () => {
    expect(crowdFor(SOOT_DEFAULTS, true)).toEqual({ count: 4, carriers: 2 });
    expect(crowdFor(SOOT_DEFAULTS, false)).toEqual({ count: 7, carriers: 3 });
  });
});

describe("buildLedge", () => {
  it("walks the top line's cap edge, bridging narrow letter gaps, ignoring the second line", () => {
    const ledge = logoLedge();
    expect(ledge.lineTop).toBe(8);
    expect(ledge.lineBottom).toBe(72);
    expect(ledge.segments).toEqual([{ from: 10, to: 485 }]);
    expect(groundAt(ledge, 250)).toBe(8);
    // Over a 4px gap between letters the ground stays at the cap line.
    expect(groundAt(ledge, 88)).toBe(8);
  });
  it("finds hiding spots on letters, spaced apart, each with room to sink", () => {
    const ledge = logoLedge();
    expect(ledge.hideSpots.length).toBeGreaterThanOrEqual(5);
    for (const s of ledge.hideSpots) {
      expect(s.cover).toBeGreaterThanOrEqual(MIN_COVER);
      expect(s.depth).toBeGreaterThan(40);
    }
    const xs = ledge.hideSpots.map((s) => s.x);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThanOrEqual(24);
  });
  it("splits at a wide gap and drops a short piece", () => {
    const w = 360;
    const ledge = buildLedge(bitmap(w, 80, [[0, 10, 100, 50], [160, 10, 120, 50], [320, 10, 8, 50]]), w, 80, 30);
    expect(ledge?.segments).toEqual([
      { from: 0, to: 99 },
      { from: 160, to: 279 },
    ]);
  });
  it("is null for an empty bitmap, and the flat fallback spans the box", () => {
    expect(buildLedge(new Uint8ClampedArray(100 * 50 * 4), 100, 50, 30)).toBeNull();
    const flat = flatLedge(300, 80, 30);
    expect(flat?.segments).toEqual([{ from: 0, to: 299 }]);
    expect(flat?.hideSpots.length).toBeGreaterThan(2);
  });
});

describe("gait", () => {
  it("ends exactly at the target, with eased starts and stops", () => {
    const g = makeGait("stroll", 100, 160, 30);
    const xs: number[] = [100];
    while (!gaitDone(g)) {
      advanceGait(g, 1 / 120);
      xs.push(bodyX(g));
    }
    expect(xs[xs.length - 1]).toBeCloseTo(160, 6);
    const v0 = xs[1] - xs[0];
    const vMid = xs[Math.floor(xs.length / 2) + 1] - xs[Math.floor(xs.length / 2)];
    const vEnd = xs[xs.length - 1] - xs[xs.length - 2];
    expect(v0).toBeLessThan(vMid * 0.2);
    expect(vEnd).toBeLessThan(vMid * 0.2);
    // Never a jump.
    for (let i = 1; i < xs.length; i++) expect(Math.abs(xs[i] - xs[i - 1])).toBeLessThan(vMid * 1.6);
  });
  it("keeps the planted foot still through each step (no sliding)", () => {
    const g = makeGait("laden", 200, 120, 32);
    let step = g.i;
    let plant = feet(g).plant;
    while (!gaitDone(g)) {
      advanceGait(g, 1 / 240);
      if (gaitDone(g)) break;
      const f = feet(g);
      if (g.i === step) expect(f.plant).toBeCloseTo(plant, 9);
      else {
        // The new planted foot is where the swinging one landed.
        expect(f.plant).toBeCloseTo(plant + g.dir * g.len, 6);
        step = g.i;
        plant = f.plant;
      }
    }
  });
  it("a carrier's steps are slower, shorter and lower than a free sprite's", () => {
    const free = makeGait("stroll", 0, 100, 32);
    const laden = makeGait("laden", 0, 100, 32);
    expect(laden.dur).toBeGreaterThan(free.dur);
    expect(laden.len).toBeLessThan(free.len);
    expect(laden.hop).toBeLessThan(free.hop);
  });
});

function world(count = 7, carriers = 3, seed = 129): World {
  const ledge = logoLedge(30);
  const random = rng(seed);
  const w = makeWorld(ledge, makeCrowd(ledge, count, carriers, 30, random), random);
  w.shyR = 130;
  return w;
}

function run(w: World, seconds: number, each?: (w: World) => void) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) {
    stepWorld(w, dt);
    each?.(w);
  }
}

describe("crowd", () => {
  it("starts spread on the ledge with the asked carriers holding coal", () => {
    const w = world();
    expect(w.sprites).toHaveLength(7);
    expect(w.sprites.filter((s) => s.load === "coal")).toHaveLength(3);
    const xs = w.sprites.map((s) => s.x).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThan(30 * 0.8);
  });
  it("in ordinary life at least two always stand still, yet they do walk", () => {
    const w = world();
    let walked = 0;
    let most = 0;
    run(w, 90, (k) => {
      const m = movingCount(k);
      most = Math.max(most, m);
      walked += m > 0 ? 1 : 0;
    });
    expect(most).toBeLessThanOrEqual(5);
    expect(walked).toBeGreaterThan(60 * 20);
  });
  it("stays on the ledge", () => {
    const w = world();
    run(w, 60, (k) => {
      for (const s of k.sprites) {
        expect(s.x).toBeGreaterThanOrEqual(10);
        expect(s.x).toBeLessThanOrEqual(485);
      }
    });
  });
  it("a carrier tires: the coal comes down, it squashes flat, then puffs back up", () => {
    const w = world();
    run(w, 0.5);
    expect(tireOne(w)).toBe(true);
    const s = w.sprites.find((k) => k.mode === "tired");
    expect(s).toBeDefined();
    let flattest = 1;
    run(w, 1.3, () => (flattest = Math.min(flattest, s?.sy ?? 1)));
    expect(flattest).toBeLessThan(0.7);
    run(w, 2.5);
    expect(s?.sy).toBeGreaterThan(0.85);
    expect(s?.load).toBe("coal");
    expect(s?.lift).toBeGreaterThan(0.8);
  });
  it("hides from a pointer close by, peeks, and comes back when it goes", () => {
    const w = world();
    run(w, 1);
    const target = w.sprites[3];
    w.threat = { x: target.x, y: groundAt(w.ledge, target.x) - 20 };
    let most = 0;
    run(w, 2.5, (k) => (most = Math.max(most, movingCount(k))));
    expect(target.sink).toBeGreaterThan(8);
    // Never all of them scuttling at once.
    expect(most).toBeLessThanOrEqual(w.sprites.length - 1);
    // A far one keeps to itself.
    const far = w.sprites.reduce((a, b) => (Math.abs(b.x - target.x) > Math.abs(a.x - target.x) ? b : a));
    expect(far.sink).toBe(0);
    w.threat = null;
    run(w, 4.5);
    expect(target.sink).toBeLessThan(1);
    expect(w.sprites.every((s) => s.mode !== "hiding")).toBe(true);
  });
  it("rises smoothly (no jump in the sink)", () => {
    const w = world();
    run(w, 1);
    const s = w.sprites[2];
    w.threat = { x: s.x, y: groundAt(w.ledge, s.x) - 20 };
    let last = s.sink;
    let biggest = 0;
    run(w, 6, (k) => {
      if (k.t > 3.5) k.threat = null;
      biggest = Math.max(biggest, Math.abs(s.sink - last));
      last = s.sink;
    });
    expect(biggest).toBeLessThan(2.5);
  });
  it("swarms to thrown candy: each takes one and eats it, carriers fetch their coal back", () => {
    const w = world();
    run(w, 1.5);
    throwCandy(w, 600, -100);
    expect(w.candies).toHaveLength(7);
    expect(w.sprites.filter((s) => s.load === "coal")).toHaveLength(0);
    expect(w.coals).toHaveLength(3);
    let most = 0;
    let carried = 0;
    run(w, 3, (k) => {
      most = Math.max(most, movingCount(k));
      carried = Math.max(carried, k.sprites.filter((s) => s.load === "candy").length);
    });
    expect(most).toBeLessThanOrEqual(6);
    run(w, 14, (k) => (carried = Math.max(carried, k.sprites.filter((s) => s.load === "candy").length)));
    expect(carried).toBeGreaterThanOrEqual(5);
    expect(w.candies).toHaveLength(0);
    expect(w.coals).toHaveLength(0);
    expect(w.sprites.filter((s) => s.load === "coal")).toHaveLength(3);
  });
  it("the still: carriers hold their coal up and one peeks over a letter", () => {
    const w = world();
    composeStill(w);
    expect(w.sprites.filter((s) => s.load === "coal" && s.lift === 1)).toHaveLength(3);
    expect(w.sprites.filter((s) => s.sink > 0)).toHaveLength(1);
    expect(w.sprites.every((s) => !s.gait)).toBe(true);
  });
});
