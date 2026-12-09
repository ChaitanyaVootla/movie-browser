import { describe, expect, it } from "vitest";
import { direct, makeMind, scatterAll, startleNear, type PointerState } from "./behaviour";
import { goalInPatch, homesFor, inAvoid, isFree, rng, roamMapFor, type Box, type HeroBoxes } from "./layout";
import { EYWA_DEFAULTS, defaultTintForScope, parseEywaParams, phoneCount } from "./params";
import { DEPTHS, OPEN, createWisp, settleWisp, startle, stepWisp, type Wisp, type WispStyle } from "./wisp";

describe("parseEywaParams", () => {
  it("defaults: five, forest", () => {
    expect(parseEywaParams(undefined)).toEqual(EYWA_DEFAULTS);
    expect(parseEywaParams({})).toEqual({ count: 5, tint: "forest", drift: 1, size: 1 });
  });
  it("sea tint and its drift; an authored drift wins", () => {
    expect(parseEywaParams({ tint: "sea" })).toMatchObject({ tint: "sea", drift: 0.9 });
    expect(parseEywaParams({ tint: " SEA ", drift: 1.2 })).toMatchObject({ tint: "sea", drift: 1.2 });
    expect(parseEywaParams({}, "sea")).toMatchObject({ tint: "sea", drift: 0.9 });
  });
  it("clamps the count to 6 at most, rounds, ignores junk", () => {
    expect(parseEywaParams({ count: 99, drift: -4, size: "2" })).toEqual({ count: 6, tint: "forest", drift: 0.3, size: 1.5 });
    expect(parseEywaParams({ count: "3.6", tint: "purple", drift: "fast", size: "" })).toEqual({
      count: 4,
      tint: "forest",
      drift: 1,
      size: 1,
    });
    expect(parseEywaParams({ count: Number.NaN, tint: 3 })).toMatchObject({ count: 5, tint: "forest" });
  });
  it("authored tint beats the per-title default; Way of Water defaults to sea", () => {
    expect(parseEywaParams({ tint: "forest" }, "sea").tint).toBe("forest");
    expect(defaultTintForScope("movie-76600")).toBe("sea");
    expect(defaultTintForScope("movie-19995")).toBe("forest");
    expect(defaultTintForScope(null)).toBe("forest");
  });
  it("phones get at most three", () => {
    expect(phoneCount(5)).toBe(3);
    expect(phoneCount(2)).toBe(2);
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
const near = (x: number, y: number, b: Box, m: number) =>
  x > b.left - m && x < b.left + b.width + m && y > b.top - m && y < b.top + b.height + m;

describe("homes and goals", () => {
  const map = roamMapFor(DESK);
  const phoneMap = roamMapFor(PHONE);
  if (!map || !phoneMap) throw new Error("no map");

  it("desktop: five homes, one near, three mid, one far, spread at least 16% w apart", () => {
    const homes = homesFor(map, 5);
    expect(homes.map((h) => h.kind).sort()).toEqual(["far", "mid", "mid", "mid", "near"]);
    for (let i = 0; i < homes.length; i++)
      for (let j = i + 1; j < homes.length; j++)
        expect(Math.hypot(homes[i].x - homes[j].x, homes[i].y - homes[j].y)).toBeGreaterThanOrEqual(DESK.width * 0.16);
    for (const h of homes) {
      expect(isFree(map, h.x, h.y)).toBe(true);
      expect(h.x).toBeLessThanOrEqual(DESK.width * 0.66);
    }
  });
  it("phone: three homes (one near, two mid), off the title block and the face", () => {
    const homes = homesFor(phoneMap, phoneCount(5));
    expect(homes.map((h) => h.kind).sort()).toEqual(["mid", "mid", "near"]);
    for (const h of homes) {
      expect(near(h.x, h.y, PHONE.logo as Box, 4)).toBe(false);
      expect(near(h.x, h.y, PHONE.rest as Box, 4)).toBe(false);
      expect(inAvoid(phoneMap, h.x, h.y)).toBe(false);
    }
  });
  it("goals stay in the patch, free, and never on the face", () => {
    const random = rng(4);
    for (const h of homesFor(map, 5)) {
      for (let i = 0; i < 50; i++) {
        const g = goalInPatch(map, h, random);
        expect(Math.hypot(g.x - h.x, g.y - h.y)).toBeLessThanOrEqual(map.patch + 1e-6);
        expect(g.x).toBeLessThanOrEqual(DESK.width * 0.66);
        expect(isFree(map, g.x, g.y) || (g.x === h.x && g.y === h.y)).toBe(true);
      }
    }
  });
  it("margins grow with the bell: a near umbrella at the new size (and at size 1.5) never rests on the logo or the face", () => {
    for (const size of [1, 1.5]) {
      const reach = DEPTHS.near.bell * 540 * size * 0.5;
      const big = roamMapFor(DESK, reach);
      if (!big) throw new Error("no map");
      const random = rng(9);
      const logo = DESK.logo as Box;
      for (const h of homesFor(big, 5)) {
        for (let i = 0; i < 40; i++) {
          const g = goalInPatch(big, h, random);
          // The umbrella spans about core ± reach sideways and reach above the core.
          expect(near(g.x, g.y - reach * 0.6, logo, reach * 0.9)).toBe(false);
          expect(g.x + reach).toBeLessThanOrEqual(DESK.width * 0.66 + 1);
        }
      }
    }
  });

  it("gives nothing for a collapsed hero", () => {
    expect(roamMapFor({ width: 0, height: 0, logo: null, rest: null, image: null })).toBeNull();
  });
});

const style: WispStyle = { drift: 1, sea: false, lean: false };
function sprite(seed = 1, kind: "near" | "mid" | "far" = "mid"): Wisp {
  const w = createWisp({ x: 500, y: 300 }, kind, DEPTHS[kind].bell * 540, style, rng(seed));
  settleWisp(w);
  return w;
}
function run(w: Wisp, seconds: number, random = rng(7), from = 0) {
  for (let i = 0; i < seconds * 60; i++) stepWisp(w, style, { t: from + i / 60, random });
}

describe("the stroke", () => {
  it("snaps shut fast, jumps ~1 bell width, then glides and reopens", () => {
    const w = sprite(2);
    w.heading = 0;
    w.aim = 0;
    // A plain snap straight up: a startle with no turn to make, at strength 1.
    startle(w, 0, -1, 1);
    w.untilSnap = 99;
    const y0 = w.y;
    const random = rng(99);
    let snapAt = -1;
    let glideAt = -1;
    let yAtGlide = 0;
    let minSpread = OPEN;
    for (let i = 0; i < 150; i++) {
      stepWisp(w, style, { t: i / 60, random });
      minSpread = Math.min(minSpread, w.spread);
      if (snapAt < 0 && w.phase === "snap") snapAt = i / 60;
      if (glideAt < 0 && snapAt >= 0 && w.phase === "glide") {
        glideAt = i / 60;
        yAtGlide = w.y;
      }
    }
    // The snap lasts 0.22..0.30 s and shuts the umbrella (to 15° for a startle).
    expect(glideAt - snapAt).toBeGreaterThan(0.2);
    expect(glideAt - snapAt).toBeLessThan(0.33);
    expect(minSpread).toBeLessThan(0.28);
    // The core jumps 0.9..1.3 bell widths during the snap.
    const jump = (y0 - yAtGlide) / w.bw;
    expect(jump).toBeGreaterThan(0.8);
    expect(jump).toBeLessThan(1.35);
    // It coasts on a little after, and 2 s on the umbrella has reopened.
    expect(y0 - w.y).toBeGreaterThan(jump * w.bw);
    expect(w.spread).toBeGreaterThan(OPEN - 0.05);
  });

  it("glides to a near stop: speed halves about every 0.6 s, then it sinks slowly", () => {
    const w = sprite(3);
    w.untilSnap = 99;
    w.vy = -120;
    run(w, 0.6);
    expect(-w.vy).toBeGreaterThan(40);
    expect(-w.vy).toBeLessThan(75);
    run(w, 6, rng(1), 0.6);
    // Terminal sinking, 0.4 bell widths a second.
    expect(w.vy).toBeGreaterThan(0);
    expect(w.vy).toBeCloseTo(0.4 * w.bw, 0);
  });

  it("strokes are irregular: intervals vary, there are doubles, darts and skipped beats", () => {
    const w = sprite(5);
    w.goalX = 560;
    w.goalY = 280;
    const starts: number[] = [];
    let phase = w.phase;
    let turns = 0;
    const random = rng(11);
    for (let i = 0; i < 60 * 240; i++) {
      stepWisp(w, style, { t: i / 60, random }, i % 2 === 1 ? 2 : 0);
      if (w.phase === "snap" && phase !== "snap") starts.push(i / 60);
      if (w.phase === "turn" && phase !== "turn") turns += 1;
      phase = w.phase;
      // Keep it near its spot, as the controller's goals would.
      w.goalX = 500;
      w.goalY = 300;
    }
    const gaps = starts.slice(1).map((s, i) => s - starts[i]);
    expect(gaps.some((g) => g < 0.5)).toBe(true); // doubles
    expect(gaps.some((g) => g > 4.6)).toBe(true); // skipped beats
    expect(turns).toBeGreaterThan(0); // darts
    const typical = gaps.filter((g) => g >= 1.8 && g <= 4.6);
    expect(Math.max(...typical) - Math.min(...typical)).toBeGreaterThan(1);
    // And it stayed in its patch-ish, finite.
    expect(Number.isFinite(w.x) && Number.isFinite(w.y)).toBe(true);
    expect(Math.hypot(w.x - 500, w.y - 300)).toBeLessThan(260);
  });

  it("holds every filament segment at its length", () => {
    const w = sprite(6, "near");
    w.untilSnap = 0;
    run(w, 8);
    for (const c of w.filaments)
      for (let k = 1; k < c.x.length; k++)
        expect(Math.hypot(c.x[k] - c.x[k - 1], c.y[k] - c.y[k - 1])).toBeCloseTo(c.len[k], 2);
  });

  it("the far one moves at 0.6 speed", () => {
    const a = sprite(8, "mid");
    const b = sprite(8, "far");
    for (const w of [a, b]) {
      w.heading = 0;
      w.aim = 0;
      startle(w, 0, -1, 1);
      run(w, 1.2, rng(3));
    }
    const ra = 300 - a.y;
    const rb = 300 - b.y;
    expect(rb / (b.bw * 0.6)).toBeCloseTo(ra / a.bw, 0);
  });
});

describe("reactions", () => {
  const map = roamMapFor(DESK);
  if (!map) throw new Error("no map");
  function group() {
    const homes = homesFor(map as NonNullable<typeof map>, 5);
    const random = rng(21);
    const wisps = homes.map((h) => {
      const w = createWisp(h, h.kind, DEPTHS[h.kind].bell * 540, style, random);
      settleWisp(w);
      return w;
    });
    return { wisps, minds: homes.map((h) => makeMind(h)), random };
  }

  it("a still pointer draws the nearest, a second after 1.5 s, never more than two; the first settles on it", () => {
    const { wisps, minds, random } = group();
    const target = { x: wisps[0].x + 120, y: wisps[0].y - 40 };
    let t = 0;
    const pointer = (stillFor: number): PointerState => ({ ...target, speed: 0, stillFor });
    direct(wisps, minds, map, pointer(0.3), t, random);
    expect(wisps.filter((w) => w.mode !== "roam")).toHaveLength(0); // not still long enough
    for (let i = 0; i < 60 * 14; i++) {
      t += 1 / 60;
      if (i % 4 === 0) direct(wisps, minds, map, pointer(0.6 + t), t, random);
      for (const w of wisps) stepWisp(w, style, { t, random }, 1);
      const drawn = wisps.filter((w) => w.mode === "curious" || w.mode === "settle").length;
      expect(drawn).toBeLessThanOrEqual(2);
    }
    const settled = wisps.filter((w) => w.mode === "settle");
    expect(settled.length).toBeGreaterThanOrEqual(1);
    for (const w of settled) expect(Math.hypot(w.x - target.x, w.y - target.y)).toBeLessThan(40);
  });

  it("never rests on the title: one dropped on the logo leaves and stays off it (60 s)", () => {
    // As the controller runs it: margins for the biggest umbrella, calm strokes kept off the title.
    const reach = DEPTHS.near.bell * 540 * 0.5;
    const map = roamMapFor(DESK, reach);
    if (!map) throw new Error("no map");
    const blocked = (x: number, y: number) => inAvoid(map, x, y);
    const { wisps, minds, random } = group();
    const w = wisps[0];
    const onLogo = { x: 300, y: 285 };
    w.x = onLogo.x;
    w.y = onLogo.y;
    settleWisp(w);
    let t = 0;
    let lastOn = 0;
    for (let i = 0; i < 60 * 60; i++) {
      t += 1 / 60;
      if (i % 4 === 0) direct(wisps, minds, map, null, t, random);
      for (const s of wisps) stepWisp(s, style, { t, random, blocked }, 1);
      if (inAvoid(map, w.x, w.y)) lastOn = t;
    }
    expect(lastOn).toBeLessThan(8);
  });

  it("a fast pass within 120 px startles; a click scatters everyone and they come home", () => {
    const { wisps, minds, random } = group();
    const w0 = wisps[0];
    const n = startleNear(wisps, minds, w0.x - 200, w0.y + 50, w0.x + 200, w0.y + 50, 0);
    expect(n).toBeGreaterThanOrEqual(1);
    expect(w0.mode).toBe("flee");
    expect(minds[0].curiousAfter).toBe(3);

    const g = group();
    scatterAll(g.wisps, g.minds, 400, 300, DESK.width, 0);
    expect(g.wisps.every((w) => w.mode === "flee" && w.flash === 1)).toBe(true);
    let t = 0;
    for (let i = 0; i < 60 * 20; i++) {
      t += 1 / 60;
      if (i % 4 === 0) direct(g.wisps, g.minds, map, null, t, g.random);
      for (const w of g.wisps) stepWisp(w, style, { t, random: g.random }, 1);
    }
    g.wisps.forEach((w, i) => {
      expect(w.mode).toBe("roam");
      expect(Math.hypot(w.x - g.minds[i].home.x, w.y - g.minds[i].home.y)).toBeLessThan(map.patch * 2.6);
    });
    void random;
  });
});
