import { describe, expect, it } from "vitest";
import { anchorPoint, findGap, planShot, segmentHitsCircle, segmentHitsRect, swingPoint, webScene, type WebSceneInput } from "./layout";
import { parseWebParams, WEB_DEFAULTS } from "./params";

// The measured desktop hero (1440x900): logo 48,210 500x121; nav items to x 438; the mask near (950, 115).
const NAV = [
  { left: 24, top: 18, width: 86, height: 28 },
  { left: 126, top: 14, width: 101, height: 36 },
  { left: 229, top: 14, width: 93, height: 36 },
  { left: 324, top: 14, width: 114, height: 36 },
  { left: 1136, top: 16, width: 84, height: 32 },
];
const perch = Array.from({ length: 10 }, (_, k) => ({ x: 60 + k * 50, y: 213 }));
const desk: WebSceneInput = {
  width: 1425,
  height: 540,
  phone: false,
  logo: { left: 48, top: 210, width: 500, height: 121 },
  perch,
  gap: [
    { x: 300, y: 213 },
    { x: 330, y: 213 },
  ],
  nav: NAV,
  face: { x: 950, y: 115, r: 107 },
  params: WEB_DEFAULTS,
};

describe("web params", () => {
  it("clamps and defaults", () => {
    expect(parseWebParams(undefined)).toEqual(WEB_DEFAULTS);
    expect(parseWebParams({ strands: 9, sag: "x", faceR: -1 })).toMatchObject({ strands: 5, sag: WEB_DEFAULTS.sag, faceR: 0 });
  });
});

describe("web scene", () => {
  it("strings five strands on desktop, every one clear of the nav items and the mask", () => {
    const s = webScene(desk);
    expect(s.plan).toHaveLength(5);
    for (const p of s.plan) {
      const a = anchorPoint(s, p.a);
      const b = anchorPoint(s, p.b);
      expect(a && b).toBeTruthy();
      if (!a || !b) continue;
      expect(s.nav.some((rc) => segmentHitsRect(a, b, rc))).toBe(false);
      expect(segmentHitsCircle(a, b, { x: 950, y: 115, r: 107 })).toBe(false);
    }
    // the outer ends are on the hero's top or left edge
    const edges = s.plan.filter((p) => p.a.kind === "point").map((p) => anchorPoint(s, p.a));
    expect(edges.every((p) => p && (p.x === 0 || p.y === 0))).toBe(true);
    // they fill the space above the logo: at least ~20% of the hero's height
    const ys = edges.map((p) => p?.y ?? 0);
    expect(210 - Math.min(...ys)).toBeGreaterThan(540 * 0.2);
  });

  it("strings five on a phone (three to the picture's top-left, two to its right edge) plus the hyphen's tie, none across the face", () => {
    const s = webScene({
      ...desk,
      width: 390,
      height: 427,
      phone: true,
      logo: { left: 65, top: 187, width: 260, height: 63 },
      perch: Array.from({ length: 8 }, (_, k) => ({ x: 70 + k * 32, y: 189 })),
      nav: [],
      face: { x: 205, y: 50, r: 45 },
    });
    // five edge lines and the hyphen's tie
    expect(s.plan).toHaveLength(6);
    const outer = s.plan.map((p) => anchorPoint(s, p.a));
    expect(outer.filter((p) => p && p.x === 390)).toHaveLength(2);
    expect(s.lineWidth).toBeGreaterThan(2);
    for (const p of s.plan) {
      const a = anchorPoint(s, p.a);
      const b = anchorPoint(s, p.b);
      if (!a || !b) throw new Error("anchor");
      expect(segmentHitsCircle(a, b, { x: 205, y: 50, r: 45 })).toBe(false);
    }
  });

  it("a mask at the picture's right end on a phone: the right lines go under it and up past it", () => {
    const face = { x: 351, y: 92, r: 48 };
    const s = webScene({
      ...desk,
      width: 390,
      height: 450,
      phone: true,
      logo: { left: 65, top: 187, width: 260, height: 63 },
      perch: Array.from({ length: 8 }, (_, k) => ({ x: 70 + k * 34, y: 189 })),
      nav: [],
      face,
    });
    expect(s.plan).toHaveLength(6);
    for (const p of s.plan) {
      const a = anchorPoint(s, p.a);
      const b = anchorPoint(s, p.b);
      if (!a || !b) throw new Error("anchor");
      expect(segmentHitsCircle(a, b, face)).toBe(false);
    }
  });

  it("works without the logo's pixels (letters spread over the box) and without a logo", () => {
    expect(webScene({ ...desk, perch: null, gap: null }).plan.length).toBe(4);
    expect(webScene({ ...desk, logo: null }).plan).toHaveLength(0);
  });
});

describe("planShot", () => {
  const s = webScene(desk);
  it("shoots a line from the top edge to a click in the empty space, clear of nav and mask", () => {
    const plan = planShot(s, { x: 300, y: 140 });
    expect(plan).not.toBeNull();
    if (!plan) return;
    expect(plan.tail.y === 0 || plan.tail.y === 66 || plan.tail.x === 0).toBe(true);
    expect(s.nav.some((rc) => segmentHitsRect(plan.tail, plan.head, rc))).toBe(false);
    // the free end starts at the click and swings round the tail to a letter
    const L = s.letters[plan.letter];
    expect(swingPoint(plan.tail, plan.head, L, 1, plan.clockwise).x).toBeCloseTo(L.x, 5);
    expect(swingPoint(plan.tail, plan.head, L, 0, plan.clockwise).y).toBeCloseTo(plan.head.y, 5);
    expect(s.nav.some((rc) => segmentHitsRect(plan.tail, L, rc))).toBe(false);
  });

  it("ignores clicks on him, on the nav, and off the hero's empty space", () => {
    expect(planShot(s, { x: 950, y: 120 })).toBeNull();
    expect(planShot(s, { x: 1100, y: 300 })).toBeNull();
    expect(planShot(s, { x: 170, y: 30 })).toBeNull();
    expect(planShot(s, { x: 200, y: 480 })).toBeNull();
  });
});

describe("findGap", () => {
  it("finds the hyphen's steady dip and not an A's slope", () => {
    const tops = new Float32Array(200).fill(10);
    for (let x = 60; x < 80; x++) tops[x] = 10 + Math.abs(x - 70) * 4; // an A: a sloping top
    for (let x = 120; x < 135; x++) tops[x] = 40; // a hyphen at mid height
    tops[119] = 10;
    expect(findGap(tops, 10, 60)).toEqual([119, 135]);
  });
});
