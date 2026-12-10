import { describe, expect, it } from "vitest";
import { direct, makeMind, makePerchPlan, pushOn, scatterAll, swipeNear, type PointerState } from "./behaviour";
import { perchPoints } from "./perch";
import {
  homesFor,
  inAvoid,
  isFree,
  nearestFree,
  pickGoal,
  rng,
  roamMapFor,
  wayBlocked,
  type Box,
  type HeroBoxes,
  type RoamMap,
} from "./layout";
import { EYWA_DEFAULTS, defaultTintForScope, parseEywaParams, phoneCount } from "./params";
import {
  CONTRACT,
  RELAX,
  bell,
  createWisp,
  fleeFrom,
  settleWisp,
  stepWisp,
  thrust,
  type Vec,
  type Wisp,
  type WispStyle,
} from "./wisp";

describe("parseEywaParams", () => {
  it("defaults: three, forest", () => {
    expect(parseEywaParams(undefined)).toEqual(EYWA_DEFAULTS);
    expect(parseEywaParams({})).toEqual({ count: 3, tint: "forest", drift: 1, size: 1 });
  });
  it("sea tint and its drift; an authored drift wins", () => {
    expect(parseEywaParams({ tint: "sea" })).toMatchObject({ tint: "sea", drift: 0.85 });
    expect(parseEywaParams({ tint: " SEA ", drift: 1.2 })).toMatchObject({ tint: "sea", drift: 1.2 });
    expect(parseEywaParams({}, "sea")).toMatchObject({ tint: "sea", drift: 0.85 });
  });
  it("clamps the count to 6 at most, rounds, ignores junk", () => {
    expect(parseEywaParams({ count: 99, drift: -4, size: "2" })).toEqual({ count: 6, tint: "forest", drift: 0.3, size: 1.5 });
    expect(parseEywaParams({ count: "3.6", tint: "purple", drift: "fast", size: "" })).toEqual({
      count: 4,
      tint: "forest",
      drift: 1,
      size: 1,
    });
    expect(parseEywaParams({ count: Number.NaN, tint: 3 })).toMatchObject({ count: 3, tint: "forest" });
  });
  it("authored tint beats the per-title default; Way of Water defaults to sea", () => {
    expect(parseEywaParams({ tint: "forest" }, "sea").tint).toBe("forest");
    expect(defaultTintForScope("movie-76600")).toBe("sea");
    expect(defaultTintForScope("movie-19995")).toBe("forest");
    expect(defaultTintForScope(null)).toBe("forest");
  });
  it("phones get at most two", () => {
    expect(phoneCount(3)).toBe(2);
    expect(phoneCount(1)).toBe(1);
  });
});

// The Avatar hero at 1440x900 (layer ~1425x540), as measured on the dev server.
const DESK: HeroBoxes = {
  width: 1425,
  height: 540,
  logo: { left: 48, top: 240, width: 495, height: 90 },
  rest: { left: 48, top: 362, width: 120, height: 146 },
  image: { left: 465, top: 0, width: 960, height: 540 },
};
const PHONE: HeroBoxes = {
  width: 390,
  height: 420,
  logo: { left: 65, top: 190, width: 260, height: 50 },
  rest: { left: 135, top: 250, width: 120, height: 115 },
  image: { left: 0, top: 0, width: 390, height: 219 },
};
const SIZE = 56;
const REACH = SIZE * 0.85;
const near = (x: number, y: number, b: Box, m: number) =>
  x > b.left - m && x < b.left + b.width + m && y > b.top - m && y < b.top + b.height + m;
function mapOf(boxes: HeroBoxes, reach = REACH): RoamMap {
  const map = roamMapFor(boxes, reach);
  if (!map) throw new Error("no map");
  return map;
}

describe("homes and goals", () => {
  const map = mapOf(DESK);
  const phoneMap = mapOf(PHONE, 40 * 0.85);

  it("desktop: five homes, mixed depths, spread at least 14% w apart, off the title and the face", () => {
    const homes = homesFor(map, 5);
    expect(homes).toHaveLength(5);
    expect(new Set(homes.map((h) => h.depth)).size).toBe(5);
    for (let i = 0; i < homes.length; i++)
      for (let j = i + 1; j < homes.length; j++)
        expect(Math.hypot(homes[i].x - homes[j].x, homes[i].y - homes[j].y)).toBeGreaterThanOrEqual(DESK.width * 0.14);
    for (const h of homes) {
      expect(isFree(map, h.x, h.y)).toBe(true);
      expect(h.x + REACH * 0.7).toBeLessThanOrEqual(DESK.width * 0.66 + 1);
    }
  });
  it("phone: two homes, off the title block and the face", () => {
    const homes = homesFor(phoneMap, phoneCount(3));
    expect(homes).toHaveLength(2);
    for (const h of homes) {
      expect(near(h.x, h.y, PHONE.logo as Box, 4)).toBe(false);
      expect(near(h.x, h.y, PHONE.rest as Box, 4)).toBe(false);
      expect(inAvoid(phoneMap, h.x, h.y)).toBe(false);
    }
  });
  it("goals are anywhere free in the hero, never on the title, the text or the face, and cover it", () => {
    const random = rng(4);
    const home = homesFor(map, 5)[0];
    let from = { x: home.x, y: home.y };
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < 200; i++) {
      const g = pickGoal(map, from, home, [], random);
      expect(isFree(map, g.x, g.y)).toBe(true);
      expect(g.x).toBeLessThanOrEqual(DESK.width * 0.66);
      minX = Math.min(minX, g.x);
      maxX = Math.max(maxX, g.x);
      minY = Math.min(minY, g.y);
      maxY = Math.max(maxY, g.y);
      from = g;
    }
    // Freely around the whole hero, not one patch.
    expect(maxX - minX).toBeGreaterThan(DESK.width * 0.45);
    expect(maxY - minY).toBeGreaterThan(DESK.height * 0.5);
  });
  it("a goal keeps apart from the others and its way does not cross the title", () => {
    const random = rng(8);
    const home = homesFor(map, 5)[1];
    const others = [{ x: 740, y: 330 }];
    let apart = 0;
    let clear = 0;
    for (let i = 0; i < 100; i++) {
      const g = pickGoal(map, home, home, others, random);
      if (others.every((o) => Math.hypot(o.x - g.x, o.y - g.y) >= DESK.width * 0.17)) apart += 1;
      if (!wayBlocked(map, home, g)) clear += 1;
    }
    expect(apart).toBeGreaterThan(75);
    expect(clear).toBeGreaterThan(85);
  });
  it("nearestFree moves a spot off the title; the push points out of it", () => {
    const p = nearestFree(map, 300, 250);
    expect(inAvoid(map, p.x, p.y)).toBe(false);
    const out = { x: 0, y: 0 };
    const w = createWisp({ x: 300, y: 250 }, 1, SIZE, style, rng(1));
    pushOn(w, [w], map, out);
    expect(out.y).toBeLessThan(-0.3); // the logo's top edge is the nearest way out
    const open = { x: 0, y: 0 };
    w.x = 760;
    w.y = 300;
    pushOn(w, [w], map, open);
    expect(Math.hypot(open.x, open.y)).toBe(0);
  });
  it("gives nothing for a collapsed hero", () => {
    expect(roamMapFor({ width: 0, height: 0, logo: null, rest: null, image: null })).toBeNull();
  });
});

const style: WispStyle = { ribs: 20, tendrils: 3, drift: 1, sea: false };
function sprite(seed = 1, depth = 1): Wisp {
  const w = createWisp({ x: 500, y: 300 }, depth, SIZE * (0.62 + 0.38 * depth), style, rng(seed));
  w.fade = 1;
  settleWisp(w, style);
  return w;
}

describe("the pulse (a jellyfish's cycle)", () => {
  it("the bell is smooth: closed at the end of the contraction, open through the pause, no steps", () => {
    expect(bell(0)).toBeCloseTo(0, 6);
    expect(bell(CONTRACT)).toBeCloseTo(1, 6);
    expect(bell(CONTRACT + RELAX)).toBeCloseTo(0, 6);
    expect(bell(0.9)).toBe(0);
    // The relaxation is longer than the contraction.
    expect(RELAX).toBeGreaterThan(CONTRACT);
    let prev = bell(0);
    let prevSlope = 0;
    for (let i = 1; i <= 1000; i++) {
      const b = bell(i / 1000);
      const slope = (b - prev) * 1000;
      expect(Math.abs(b - prev)).toBeLessThan(0.007);
      expect(Math.abs(slope - prevSlope)).toBeLessThan(0.08);
      prev = b;
      prevSlope = slope;
    }
  });
  it("thrust starts and ends at zero in every part, is forward over a cycle, with a second smaller push", () => {
    expect(thrust(0)).toBeCloseTo(0, 6);
    expect(thrust(0.999999)).toBe(0);
    let total = 0;
    let contraction = 0;
    let prev = 0;
    for (let i = 0; i < 2000; i++) {
      const f = thrust(i / 2000);
      expect(Math.abs(f - prev)).toBeLessThan(0.05);
      prev = f;
      total += f / 2000;
      if (i / 2000 < CONTRACT) contraction += f / 2000;
    }
    expect(contraction).toBeCloseTo(1, 2);
    expect(total).toBeGreaterThan(1);
    expect(total).toBeLessThan(1.2);
    // Passive energy recapture: a push in the pause, after the refill's braking.
    expect(thrust(CONTRACT + RELAX * 0.3)).toBeLessThan(0);
    expect(thrust(CONTRACT + RELAX + 0.02)).toBeGreaterThan(0);
  });

  it("swimming is a smooth surge: the speed swells and decays, never jumps; it peaks near the end of the contraction", () => {
    const w = sprite(2);
    w.goalX = 500;
    w.goalY = -400; // far above: full pulses, straight up
    w.heading = 0;
    const random = rng(5);
    let prevV = 0;
    let prevH = w.heading;
    let maxStep = 0;
    let maxTurn = 0;
    let peak = 0;
    let peakPhase = 0;
    const y0 = w.y;
    for (let i = 0; i < 60 * 30; i++) {
      stepWisp(w, style, { t: i / 60, random });
      const v = Math.hypot(w.vx, w.vy);
      if (i > 0) {
        maxStep = Math.max(maxStep, Math.abs(v - prevV));
        maxTurn = Math.max(maxTurn, Math.abs(w.heading - prevH));
      }
      if (i > 60 * 8 && v > peak) {
        peak = v;
        peakPhase = w.phase;
      }
      prevV = v;
      prevH = w.heading;
    }
    // No snap: the speed changes by under 2.5 px/s in any 1/60 s (a 150 px/s² ceiling).
    expect(maxStep).toBeLessThan(2.5);
    // No instant turn: under 0.7 degrees a step.
    expect(maxTurn).toBeLessThan(0.0125);
    // The surge peaks late in the contraction (or just after), as in Aurelia.
    expect(peakPhase).toBeGreaterThan(CONTRACT * 0.55);
    expect(peakPhase).toBeLessThan(CONTRACT + 0.08);
    // Plainly moving, never darting: a peak of 0.3..1.2 rib lengths a second.
    expect(peak / w.size).toBeGreaterThan(0.3);
    expect(peak / w.size).toBeLessThan(1.2);
    // And it travelled up, about half to one and a half rib lengths a pulse.
    const perPulse = (y0 - w.y) / (30 / 3.3) / w.size;
    expect(perPulse).toBeGreaterThan(0.4);
    expect(perPulse).toBeLessThan(1.6);
  });

  it("at its goal it holds its height with weak pulses (it bobs, it does not sink away)", () => {
    const w = sprite(3);
    const random = rng(6);
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < 60 * 90; i++) {
      stepWisp(w, style, { t: i / 60, random });
      if (i > 60 * 10) {
        lo = Math.min(lo, w.y);
        hi = Math.max(hi, w.y);
      }
    }
    expect(Math.abs(w.y - 300)).toBeLessThan(w.size * 0.9);
    expect(Math.abs(w.x - 500)).toBeLessThan(w.size * 0.9);
    // It bobs: a visible rise and sink each cycle.
    expect(hi - lo).toBeGreaterThan(3);
  });

  it("a change of course is a curve over several pulses", () => {
    const w = sprite(4);
    w.heading = 0;
    w.goalX = 1100; // far to the right
    w.goalY = 300;
    const random = rng(7);
    let t90 = -1;
    for (let i = 0; i < 60 * 20; i++) {
      stepWisp(w, style, { t: i / 60, random });
      if (t90 < 0 && w.heading > 25 * (Math.PI / 180)) t90 = i / 60;
    }
    // It did turn, and it took more than a second and a half to lean 25°.
    expect(t90).toBeGreaterThan(1.5);
    expect(t90).toBeLessThan(12);
    expect(w.x).toBeGreaterThan(560);
  });

  it("pulse periods vary, a few seconds each", () => {
    const w = sprite(5);
    const random = rng(11);
    const starts: number[] = [];
    let prev = w.phase;
    for (let i = 0; i < 60 * 120; i++) {
      stepWisp(w, style, { t: i / 60, random }, i % 2 === 1 ? 2 : 0);
      if (w.phase < prev) starts.push(i / 60);
      prev = w.phase;
    }
    const gaps = starts.slice(1).map((s, i) => s - starts[i]);
    expect(Math.min(...gaps)).toBeGreaterThan(2.4);
    expect(Math.max(...gaps)).toBeLessThan(4.4);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(0.5);
  });

  it("holds every filament segment at its length, and the tips lag the bell", () => {
    const w = sprite(6);
    w.goalY = -200;
    const random = rng(2);
    for (let i = 0; i < 60 * 8; i++) stepWisp(w, style, { t: i / 60, random });
    for (const c of [...w.ribs, ...w.tendrils])
      for (let k = 1; k < c.x.length; k++)
        expect(Math.hypot(c.x[k] - c.x[k - 1], c.y[k] - c.y[k - 1])).toBeCloseTo(c.len[k], 2);
    expect(Number.isFinite(w.ribs[0].x[6])).toBe(true);
  });

  it("is true to the clock at any frame rate: 144 Hz and 48 Hz frames travel like 60 Hz ones", () => {
    const rise = (hz: number) => {
      const w = sprite(12);
      w.goalY = -400;
      w.heading = 0;
      const random = rng(3);
      for (let i = 0; i < 12 * hz; i++) stepWisp(w, style, { t: i / hz, random }, 60 / hz, 1 / hz);
      for (const c of w.ribs) expect(Number.isFinite(c.x[6]) && Number.isFinite(c.y[6])).toBe(true);
      return 300 - w.y;
    };
    const at60 = rise(60);
    expect(rise(144) / at60).toBeGreaterThan(0.9);
    expect(rise(144) / at60).toBeLessThan(1.1);
    expect(rise(48) / at60).toBeGreaterThan(0.9);
    expect(rise(48) / at60).toBeLessThan(1.1);
  });

  it("a far one is smaller and slower", () => {
    const a = sprite(8, 1);
    const b = sprite(8, 0.6);
    expect(b.size).toBeLessThan(a.size);
    for (const w of [a, b]) {
      w.goalY = -400;
      w.heading = 0;
      const random = rng(3);
      for (let i = 0; i < 60 * 12; i++) stepWisp(w, style, { t: i / 60, random });
    }
    expect((300 - b.y) / b.size).toBeLessThan((300 - a.y) / a.size);
  });
});

describe("reactions", () => {
  const map = mapOf(DESK);
  /** The seed over the logo or the text themselves (a quarter of a rib of margin). */
  const onTitle = (w: Wisp) =>
    near(w.x, w.y, DESK.logo as Box, w.size * 0.25) || near(w.x, w.y, DESK.rest as Box, w.size * 0.25);
  function group() {
    const homes = homesFor(map, 5);
    const random = rng(21);
    const wisps = homes.map((h) => {
      const w = createWisp(h, h.depth, SIZE * (0.62 + 0.38 * h.depth), style, random);
      w.fade = 1;
      settleWisp(w, style);
      return w;
    });
    const push = (w: Wisp, out: Vec) => pushOn(w, wisps, map, out);
    return { wisps, minds: homes.map((h) => makeMind(h)), random, push };
  }
  /** Runs the group; returns the biggest speed change in one step (smoothness). */
  function run(g: ReturnType<typeof group>, seconds: number, from: number, pointer: (t: number) => PointerState | null, each?: (t: number) => void) {
    let t = from;
    let maxStep = 0;
    for (let i = 0; i < seconds * 60; i++) {
      t += 1 / 60;
      if (i % 2 === 0) direct(g.wisps, g.minds, map, pointer(t), t, g.random);
      for (const w of g.wisps) {
        const v0 = Math.hypot(w.vx, w.vy);
        stepWisp(w, style, { t, random: g.random, push: g.push }, 1);
        maxStep = Math.max(maxStep, Math.abs(Math.hypot(w.vx, w.vy) - v0));
      }
      each?.(t);
    }
    return { t, maxStep };
  }

  it("a still pointer draws the nearest, a second after 1.5 s, never more than two; they settle beside it", () => {
    const g = group();
    const target = { x: g.wisps[0].x + 150, y: g.wisps[0].y - 60 };
    direct(g.wisps, g.minds, map, { ...target, speed: 0, stillFor: 0.3 }, 0, g.random);
    expect(g.wisps.filter((w) => w.mode !== "roam")).toHaveLength(0); // not still long enough
    const r = run(
      g,
      30,
      0,
      (t) => ({ ...target, speed: 0, stillFor: 0.6 + t }),
      () => expect(g.wisps.filter((w) => w.mode === "curious" || w.mode === "settle").length).toBeLessThanOrEqual(2)
    );
    const settled = g.wisps.filter((w) => w.mode === "settle");
    expect(settled.length).toBeGreaterThanOrEqual(1);
    for (const w of settled) {
      const d = Math.hypot(w.x - target.x, w.y - target.y);
      expect(d).toBeLessThan(w.size * 1.3);
      expect(d).toBeGreaterThan(w.size * 0.3); // beside the pointer, not under it
    }
    expect(r.maxStep).toBeLessThan(3);
  });

  it("a pointer resting on the title: they come, but sit off it", () => {
    const g = group();
    const target = { x: 420, y: 285 }; // on the logo
    run(g, 40, 0, (t) => ({ ...target, speed: 0, stillFor: 0.6 + t }));
    for (const w of g.wisps.filter((s) => s.mode === "settle")) expect(inAvoid(map, w.goalX, w.goalY)).toBe(false);
  });

  it("never rests on the title: one dropped on the logo swims off it and stays off (90 s)", () => {
    const g = group();
    const w = g.wisps[0];
    w.x = 300;
    w.y = 285;
    settleWisp(w, style);
    let lastOn = 0;
    run(g, 90, 0, () => null, (t) => {
      if (onTitle(w)) lastOn = t;
    });
    expect(lastOn).toBeLessThan(15);
  });

  it("left alone they roam the whole hero, apart from each other, off the title and the face", () => {
    const g = group();
    let minX = Infinity;
    let maxX = -Infinity;
    let onText = 0;
    let closest = Infinity;
    let n = 0;
    run(g, 180, 0, () => null, () => {
      n += 1;
      g.wisps.forEach((w, i) => {
        minX = Math.min(minX, w.x);
        maxX = Math.max(maxX, w.x);
        if (onTitle(w)) onText += 1;
        expect(w.x).toBeLessThan(DESK.width * 0.66 + 10);
        expect(w.y).toBeGreaterThan(40);
        expect(w.y).toBeLessThan(DESK.height + 10);
        for (let j = i + 1; j < g.wisps.length; j++)
          closest = Math.min(closest, Math.hypot(w.x - g.wisps[j].x, w.y - g.wisps[j].y));
      });
    });
    expect(maxX - minX).toBeGreaterThan(DESK.width * 0.4);
    // Passing over the title is rare and brief.
    expect(onText / (n * 5)).toBeLessThan(0.01);
    expect(closest).toBeGreaterThan(30);
  }, 30000);

  it("a fast pass within 130 px sends it swimming away, smoothly; then it roams on", () => {
    const g = group();
    const w0 = g.wisps[0];
    const before = { x: w0.x, y: w0.y };
    const n = swipeNear(g.wisps, g.minds, w0.x - 200, w0.y + 50, w0.x + 200, w0.y + 50, 0);
    expect(n).toBeGreaterThanOrEqual(1);
    expect(w0.mode).toBe("flee");
    expect(g.minds[0].curiousAfter).toBe(3);
    // Nothing moved yet: no teleport, no instant velocity.
    expect(w0.x).toBe(before.x);
    expect(Math.hypot(w0.vx, w0.vy)).toBe(0);
    const first = run(g, 2.5, 0, () => null);
    expect(first.maxStep).toBeLessThan(6);
    // Up and away from the path (it passed below), carried along the swat.
    expect(w0.y).toBeLessThan(before.y - 20);
    const speed = Math.hypot(w0.vx, w0.vy);
    expect(speed).toBeLessThan(260);
    run(g, 8, first.t, () => null);
    expect(w0.mode).toBe("roam");
  });

  it("a click scatters everyone gently (nearest most) and they roam on, off the title", () => {
    const g = group();
    const at = { x: 700, y: 300 };
    const d0 = g.wisps.map((w) => Math.hypot(w.x - at.x, w.y - at.y));
    scatterAll(g.wisps, g.minds, at.x, at.y, DESK.width, 0);
    expect(g.wisps.every((w) => w.mode === "flee" && w.flash > 0)).toBe(true);
    const r = run(g, 3, 0, () => null);
    expect(r.maxStep).toBeLessThan(6);
    const nearest = d0.indexOf(Math.min(...d0));
    expect(Math.hypot(g.wisps[nearest].x - at.x, g.wisps[nearest].y - at.y)).toBeGreaterThan(d0[nearest] + 25);
    run(g, 25, r.t, () => null);
    for (const w of g.wisps) {
      expect(w.mode).toBe("roam");
      expect(w.x).toBeLessThan(DESK.width * 0.66 + 10);
    }
  });

  it("fleeFrom is a wish, not a jump", () => {
    const w = sprite(9);
    const h = w.heading;
    fleeFrom(w, 1, 0, 1, 150);
    expect(w.heading).toBe(h);
    expect(w.vx).toBe(0);
    stepWisp(w, style, { t: 0, random: rng(1) });
    expect(Math.abs(w.vx)).toBeLessThan(1.5);
  });
});

describe("landing on the title", () => {
  /** Two block letters with a gap between them: x 10..40 and 70..110, top at y 8. */
  function bitmap() {
    const w = 120;
    const h = 60;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 8; y < 50; y++)
      for (let x = 0; x < w; x++) if ((x >= 10 && x <= 40) || (x >= 70 && x <= 110)) data[(y * w + x) * 4 + 3] = 255;
    // A speck above the gap: not a letter.
    data[(4 * w + 55) * 4 + 3] = 255;
    return { data, w, h };
  }
  it("perch points sit on the letters' top edges, never in a gap or on a speck", () => {
    const { data, w, h } = bitmap();
    const points = perchPoints(data, w, h);
    expect(points.length).toBeGreaterThanOrEqual(2);
    for (const p of points) {
      expect((p.x >= 10 && p.x <= 40) || (p.x >= 70 && p.x <= 110)).toBe(true);
      expect(p.y).toBe(8);
    }
    expect(perchPoints(new Uint8ClampedArray(120 * 60 * 4), 120, 60)).toEqual([]);
  });

  const map = mapOf(DESK);
  it("now and then one comes down onto a letter, folds, glows over about a second, and lifts off after 5-10 s", () => {
    const homes = homesFor(map, 3);
    const random = rng(33);
    const wisps = homes.map((h) => {
      const w = createWisp(h, h.depth, SIZE * (0.62 + 0.38 * h.depth), style, random);
      w.fade = 1;
      settleWisp(w, style);
      return w;
    });
    const minds = homes.map((h) => makeMind(h));
    const plan = makePerchPlan(random);
    plan.points = [{ x: 120, y: 246 }, { x: 300, y: 244 }, { x: 480, y: 250 }];
    const push = (w: Wisp, out: Vec) => pushOn(w, wisps, map, out);
    let t = 0;
    let maxStep = 0;
    let most = 0;
    let landedAt = -1;
    let leftAt = -1;
    let perchAtOne = 0;
    let perchPeak = 0;
    let glowPeak = 0;
    let sat: { x: number; y: number } | null = null;
    for (let i = 0; i < 60 * 150; i++) {
      t += 1 / 60;
      if (i % 2 === 0) direct(wisps, minds, map, null, t, random, plan);
      for (const w of wisps) {
        const v0 = Math.hypot(w.vx, w.vy);
        stepWisp(w, style, { t, random, push }, 1);
        maxStep = Math.max(maxStep, Math.abs(Math.hypot(w.vx, w.vy) - v0));
      }
      const on = wisps.filter((w) => w.mode === "land" || w.mode === "perch");
      most = Math.max(most, on.length);
      const p = wisps.find((w) => w.mode === "perch");
      if (p && landedAt < 0) landedAt = t;
      if (p && landedAt > 0 && leftAt < 0) {
        if (t - landedAt >= 1 && perchAtOne === 0) perchAtOne = p.perch;
        perchPeak = Math.max(perchPeak, p.perch);
        glowPeak = Math.max(glowPeak, p.glow);
        if (t - landedAt > 4) sat = { x: p.x, y: p.y };
      }
      if (!p && landedAt > 0 && leftAt < 0) leftAt = t;
    }
    expect(landedAt).toBeGreaterThan(5);
    expect(landedAt).toBeLessThan(60);
    // On one of the letter points (within a few px), not in a gap.
    expect(sat).not.toBeNull();
    if (sat) {
      const s = sat;
      expect(Math.min(...plan.points.map((q) => Math.hypot(q.x - s.x, q.y - s.y)))).toBeLessThan(10);
    }
    // The glow is a brightening over about a second, not a flash.
    expect(perchAtOne).toBeGreaterThan(0.45);
    expect(perchAtOne).toBeLessThan(0.8);
    expect(perchPeak).toBeGreaterThan(0.95);
    expect(glowPeak).toBeGreaterThan(1.45);
    // It sat 5-10 s, then left; never more than two on the title; all of it smooth.
    expect(leftAt - landedAt).toBeGreaterThanOrEqual(4.9);
    expect(leftAt - landedAt).toBeLessThan(10.6);
    expect(most).toBeLessThanOrEqual(2);
    expect(maxStep).toBeLessThan(3);
  });

  it("with no readable logo nobody lands", () => {
    const homes = homesFor(map, 3);
    const random = rng(34);
    const wisps = homes.map((h) => createWisp(h, h.depth, SIZE, style, random));
    const minds = homes.map((h) => makeMind(h));
    const plan = makePerchPlan(random);
    for (let i = 0; i < 60 * 40; i++) {
      direct(wisps, minds, map, null, i / 60, random, plan);
      for (const w of wisps) stepWisp(w, style, { t: i / 60, random }, 1);
    }
    expect(wisps.every((w) => w.mode === "roam")).toBe(true);
  });
});
