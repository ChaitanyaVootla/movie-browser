import { describe, expect, it } from "vitest";
import { createRng, type Rect } from "../kit";
import { createDrops, type Ground } from "./drops";
import { bakeKeep, composeLacquer, dripAt, herLeft, onHer, onText, outline, PICTURE, rim, roomBelow, satellites, type LacquerScene } from "./layout";
import { gapsBetween, nearFrom } from "./letters";
import { BLACK_LACQUER_DEFAULTS, parseBlackLacquerParams } from "./params";
import { curtainAt, CURTAIN_S, curtainEnd, curtainFingers, grownDrips, heavyDrip, LET_GO, letGo, risingStrip, RUN, sheetDrips, SLIDE_S, slideAt } from "./pour";
import { MAX_DRIPS, MAX_POINTS } from "./shaders";
import { crownAt, CROWN_S, goOf, hurryOf, phaseAt, THIRD } from "./story";
import { extend, lengthOf, letFly, LONGEST, pointAt, sample, SHORTEST, straightSlash, widthAt, type PathPoint } from "./strokes";

const rect = (left: number, top: number, width: number, height: number): Rect => ({ left, top, width, height });
/** As measured on the page: layer, the picture's place and scale, title, texts. */
const place = (w: number, h: number, x: number, scale: number, ink: Rect, quiet: Rect, phone = false): LacquerScene =>
  composeLacquer({ w, h, phone, picture: { x, y: 0, w: PICTURE.width * scale, h: PICTURE.height * scale }, ink, quiet });
const SCENES: Record<string, LacquerScene> = {
  phone: place(390, 464, 0, 0.1016, rect(65, 187, 261, 96), rect(27, 295, 337, 136), true),
  tablet: place(820, 708, -439, 0.3278, rect(32, 324, 500, 184), rect(32, 532, 391, 152)),
  small: place(1024, 461, 205, 0.2133, rect(48, 61, 500, 184), rect(48, 277, 391, 152)),
  laptop: place(1280, 480, 427, 0.2222, rect(48, 80, 500, 184), rect(48, 296, 391, 152)),
  desk: place(1440, 540, 480, 0.25, rect(48, 140, 500, 184), rect(48, 356, 391, 152)),
  wide: place(1920, 648, 768, 0.3, rect(48, 248, 500, 184), rect(48, 464, 391, 152)),
};
const each = Object.entries(SCENES);

describe("the lacquer's place", () => {
  it.each(each)("%s: never lies on her", (_, s) => {
    for (let y = 0; y < rim(s.edge, s.w * 0.9) - 6; y += 4) {
      const left = herLeft(s.view, y);
      // Her feet stand just over the pool.
      if (y > s.view.y + 0.9 * s.view.h) continue;
      for (let x = Math.max(0, left); x < Math.min(s.w, s.view.x + 0.93 * s.view.w); x += 4) expect(outline(s, s.drips, x, y)).toBeGreaterThan(0);
    }
  });
  it.each(each)("%s: title and texts stand on black", (_, s) => {
    for (const r of [s.ink, s.quiet]) {
      if (!r) throw new Error("no text");
      for (const x of [r.left, r.left + r.width / 2, r.left + r.width]) for (const y of [r.top, r.top + r.height]) expect(outline(s, s.drips, x, y)).toBeLessThan(0);
    }
  });
  it.each(each)("%s: leaves her a wide yellow, and fits the shader", (_, s) => {
    expect(s.view.x + 0.836 * s.view.w).toBeLessThan(s.w);
    expect(s.herLeft).toBeGreaterThan(s.phone ? 0 : s.edge.x1);
    expect(s.drips.length).toBeLessThanOrEqual(MAX_DRIPS);
    expect(curtainFingers(s, 1).length + s.drips.length).toBeLessThanOrEqual(MAX_DRIPS);
  });
  it.each(each)("%s: the heavy drip has room and stays off her", (_, s) => {
    const d = s.drips[s.heavy];
    const room = Math.min(roomBelow(s.edge, s.view, d), s.h * 0.24);
    expect(d.lift).toBe(0);
    expect(room).toBeGreaterThan(s.edge.unit * 2);
    for (let y = d.tip; y < d.tip + room; y += 4) expect(onHer(s, d.x, y, 8)).toBe(false);
  });
  it.each(each)("%s: the cut that opens by itself keeps off texts and yellow", (_, s) => {
    for (let t = 0; t <= 1; t += 0.1) {
      const [a, b] = s.free;
      const [x, y] = [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t];
      expect(onText(s, x, y)).toBe(false);
      if (s.ink) expect(y < s.ink.top || y > s.ink.top + s.ink.height || x > s.ink.left + s.ink.width).toBe(true);
    }
  });
  it.each(each)("%s: small drops lie beside the edge, on the yellow", (_, s) => {
    const beads = satellites(s);
    expect(beads.length).toBeGreaterThanOrEqual(3);
    for (const b of beads) {
      expect(outline(s, s.drips, b.x, b.y)).toBeGreaterThan(b.r);
      expect(onHer(s, b.x, b.y)).toBe(false);
    }
  });
  it("keeps the black under the small texts", () => {
    const k = bakeKeep(SCENES.desk, 144, 54, () => 0);
    expect(k.data.length % (144 * 54)).toBe(0);
    const at = (x: number, y: number) => k.data[(Math.floor(y / 10) * 144 + Math.floor(x / 10)) * (k.data.length / (144 * 54)) + 1];
    expect(at(200, 430)).toBeGreaterThan(200);
    expect(at(1100, 200)).toBe(0);
  });
});

describe("a cut", () => {
  const path = (n: number, step: number): PathPoint[] => {
    const p: PathPoint[] = [];
    for (let i = 0; i < n; i++) extend(p, 100 + i * step, 200 - i * step * 0.2);
    return p;
  };
  it("makes no mere nicks: a short flick flies on", () => {
    const c = { ...straightSlash({ x: 0, y: 0 }, { x: 1, y: 0 }, 0, 5, 1, 3, 1000), path: path(3, 9) };
    letFly(c, 900);
    expect(lengthOf(c.path)).toBeGreaterThanOrEqual(SHORTEST - 1);
    expect(lengthOf(c.path)).toBeLessThan(LONGEST);
  });
  it("is thin at both ends and thinner while it is short", () => {
    const c = straightSlash({ x: 0, y: 0 }, { x: 400, y: 0 }, 0.03, 6, 1, 3, 1000);
    c.head = 400;
    const belly = Math.max(...Array.from({ length: 40 }, (_, i) => widthAt(c, i * 10)));
    expect(belly).toBeGreaterThan(4);
    expect(widthAt(c, 0)).toBeLessThan(belly * 0.4);
    expect(widthAt(c, 400)).toBe(0);
    c.head = 40;
    expect(widthAt(c, 16)).toBeLessThan(belly * 0.6);
  });
  it("goes to the shader in at most its points, along the path", () => {
    const c = straightSlash({ x: 0, y: 0 }, { x: 900, y: 0 }, 0.1, 6, 1, 3, 1000);
    c.head = lengthOf(c.path);
    const points = sample(c, MAX_POINTS);
    expect(points.length).toBe(MAX_POINTS * 4);
    expect(points[points.length - 4]).toBeCloseTo(900, 0);
    expect(pointAt(c.path, c.head / 2).y).toBeGreaterThan(60);
  });
});

describe("what it does by itself", () => {
  it("a drip gets heavy first, then gives way, and hangs lower for good", () => {
    expect(heavyDrip(0)).toEqual({ down: 0, fat: 0 });
    expect(heavyDrip(RUN.swell * 0.7).down).toBe(0);
    expect(heavyDrip(RUN.swell * 0.7).fat).toBeGreaterThan(0.5);
    let was = 0;
    for (let t = 0; t <= RUN.end; t += 0.05) {
      const { down } = heavyDrip(t);
      expect(down).toBeGreaterThanOrEqual(was - 1e-6);
      expect(down - was).toBeLessThan(0.1);
      was = down;
    }
    expect(was).toBeGreaterThan(0.98);
  });
  it("a drop stretches the drip, and the thread comes back to rest", () => {
    expect(letGo(LET_GO - 0.01, 10).longer).toBeGreaterThan(12);
    expect(Math.abs(letGo(LET_GO + 1.5, 10).longer)).toBeLessThan(0.1);
  });
});

describe("the third go", () => {
  it("is a silence, eight cuts, a slide, two seconds of yellow, a curtain", () => {
    expect(THIRD.cuts[0]).toBeGreaterThan(0.35);
    expect([0, THIRD.slide, THIRD.bare, THIRD.curtain, THIRD.end].map(phaseAt)).toEqual(["cuts", "slide", "bare", "curtain", "over"]);
    expect(THIRD.curtain - THIRD.bare).toBe(2);
    expect([1, 2, 3, 4, 5, 6].map(goOf)).toEqual([1, 2, 3, 1, 2, 3]);
  });
  it("never brightens at once: the yellow takes more than 0.6 s", () => {
    const h = 540;
    let from = 0;
    let to = 0;
    for (let t = 0; t <= SLIDE_S; t += 0.01) {
      const share = slideAt(t, h) / h;
      if (share < 0.1) from = t;
      if (share < 0.95) to = t;
    }
    expect(to - from).toBeGreaterThan(0.6);
    expect(slideAt(SLIDE_S, h)).toBeGreaterThan(h + 100);
    expect(curtainAt(0, h)).toBeLessThan(-40);
    expect(curtainAt(CURTAIN_S, h)).toBeGreaterThan(h + 60);
  });
  it("the sheet takes no drip down over her", () => {
    const s = SCENES.desk;
    const limit = s.herLeft - 12;
    for (const d of sheetDrips(s.drips, s.h * 0.2, limit, s.h)) expect(d.x).toBeLessThan(limit);
    expect(sheetDrips(s.drips, 0, limit, s.h)).toHaveLength(s.drips.length);
  });
  it("the new edge is the old one again when the curtain is down", () => {
    const s = SCENES.desk;
    expect(grownDrips(s.drips, -70, s.h).filter((d) => d.y0 > 0)).toHaveLength(0);
    const end = grownDrips(s.drips, curtainAt(CURTAIN_S, s.h), s.h);
    end.forEach((d, i) => expect(d.tip).toBeCloseTo(s.drips[i].tip, 3));
    expect(risingStrip(SCENES.phone, CURTAIN_S)).toBeCloseTo(SCENES.phone.edge.strip, 3);
  });
  it("the fingers run ahead of the front", () => {
    const s = SCENES.desk;
    const fingers = curtainFingers(s, 1.6);
    const front = curtainAt(1.6, s.h);
    const longest = fingers.reduce((a, b) => (b.tip > a.tip ? b : a));
    expect(curtainEnd(s, front, fingers, longest.x)).toBeGreaterThan(front + s.edge.unit * 4);
    expect(dripAt(longest, longest.x, longest.tip)).toBeLessThan(0);
  });
  it("cuts between the letters, from left to right", () => {
    // Four bars with gaps between them.
    const [w, h] = [200, 60];
    const alpha = Array.from({ length: w * h }, (_, i) => (i % w) % 50 < 36 ? 255 : 0);
    const ink = rect(40, 100, w, h);
    const near = nearFrom(alpha, w, h, ink);
    expect(near(40 + 18, 130)).toBeGreaterThan(near(40 + 43, 130));
    const xs = gapsBetween(near, ink, THIRD.cuts.length).map(([a, b]) => (a.x + b.x) / 2);
    expect(xs).toHaveLength(THIRD.cuts.length);
    for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThan(xs[i - 1]);
  });
});

describe("drops", () => {
  const run = (taboo: Ground["taboo"], wet: boolean) => {
    const drops = createDrops(createRng(7));
    drops.throwFan(400, 200, 1, -0.1, 600, 14, 7, 0.4);
    let landed = 0;
    for (let i = 0; i < 240; i++) drops.step(1 / 60, { wet: () => wet, taboo, landed: () => landed++ });
    return { drops, landed };
  };
  it("land, and lie there for a while", () => {
    const { drops, landed } = run(() => false, false);
    expect(landed).toBeGreaterThanOrEqual(6);
    expect(drops.moving).toBe(false);
  });
  it("never lie on her", () => {
    const { drops } = run((x) => x > 460, false);
    for (const d of drops.list) expect(d.x).toBeLessThanOrEqual(460);
  });
});

describe("small rules", () => {
  it("a hole opens fast, and much bare ground hurries the closing", () => {
    expect(crownAt(0)).toBe(0);
    expect(crownAt(CROWN_S)).toBe(1);
    expect(hurryOf(10, 100)).toBe(1);
    expect(hurryOf(200, 100)).toBeGreaterThan(2);
  });
  it("reads its params", () => {
    expect(parseBlackLacquerParams({})).toEqual(BLACK_LACQUER_DEFAULTS);
  });
});
