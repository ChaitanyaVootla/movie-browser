import { describe, expect, it } from "vitest";
import { createRng } from "./aero";
import { burnField, burnFront, renderBurn } from "./burn";
import { flickPose, idleFlick, stepFlick, throwFlick } from "./flick";
import { cardScene } from "./layout";
import { JOKER_CARD_DEFAULTS } from "./params";
import { cssTransform, lightFor, lowestY, project, rotation, type Pose } from "./pose";

const pose = (p: Partial<Pose>): Pose => ({ x: 100, y: 100, scale: 1, cam: 0, yaw: 0, phi: 0, twist: 0, ...p });

describe("pose", () => {
  it("face on: identity, face lit, corners where they should be", () => {
    const p = pose({});
    const m = rotation(p);
    expect(m.map((v) => Math.round(v * 1e6) / 1e6)).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    expect(lightFor(m).face).toBe(true);
    expect(project(p, m, 20, 30)).toEqual({ x: 120, y: 130 });
    expect(lowestY(p, m, 40, 60)).toBeCloseTo(130);
  });

  it("turned over: the back shows; edge on: the card is a line", () => {
    expect(lightFor(rotation(pose({ phi: Math.PI }))).face).toBe(false);
    const edge = pose({ phi: Math.PI / 2 });
    const m = rotation(edge);
    expect(Math.abs(lowestY(edge, m, 40, 60) - 100)).toBeLessThan(0.01);
  });

  it("a side seen nearly edge on is darker than one facing the light", () => {
    const flatOn = lightFor(rotation(pose({})));
    const grazing = lightFor(rotation(pose({ phi: 1.35 })));
    expect(grazing.shade).toBeGreaterThan(flatOn.shade);
  });

  it("writes a 3D transform about the card's centre", () => {
    const t = cssTransform(pose({ phi: 1 }), 40, 60);
    expect(t).toMatch(/^translate3d\(80\.00px, 70\.00px, 0\) perspective\(1100px\) scale3d/);
    expect(t).toContain("rotateX(1.0000rad)");
  });
});

describe("burn", () => {
  const field = burnField(40, 56, 1, createRng(3));

  it("starts at the chosen bottom corner and reaches the far corner last", () => {
    expect(field.t[55 * 40 + 39]).toBeLessThan(field.t[0]);
    expect(field.max).toBeGreaterThan(0.8);
  });

  it("the front starts off the card and ends past it, never going back", () => {
    expect(burnFront(0, field)).toBeLessThan(0);
    expect(burnFront(1, field)).toBeGreaterThan(field.max);
    let prev = -Infinity;
    for (let p = 0; p <= 1; p += 0.05) {
      const f = burnFront(p, field);
      expect(f).toBeGreaterThanOrEqual(prev);
      prev = f;
    }
  });

  it("burnt pixels go, the line glows, unburnt pixels are untouched", () => {
    const art = new Uint8ClampedArray(40 * 56 * 4).fill(200);
    const out = art.slice();
    const mid = burnFront(0.5, field);
    const g = renderBurn(out, art, field, mid, 0);
    expect(g.dirty.w).toBeGreaterThan(0);
    expect(g.amount).toBeGreaterThan(0);
    // The lit corner (bottom right) is gone; the far corner (top left) is the card as drawn.
    expect(out[(55 * 40 + 39) * 4 + 3]).toBe(0);
    expect(Array.from(out.slice(0, 4))).toEqual([200, 200, 200, 200]);
    // Frame by frame, touching only the band near the line, it ends with nothing left.
    let prev = mid;
    let all = g;
    for (let p = 0.55; p <= 1.0001; p += 0.05) {
      const f = burnFront(Math.min(1, p), field);
      all = renderBurn(out, art, field, f, 0, prev);
      prev = f;
    }
    expect(all.amount).toBe(0);
    for (let i = 3; i < out.length; i += 4) expect(out[i]).toBe(0);
  });
});

describe("flick", () => {
  it("is thrown toward the side with more room, spinning, and leaves the hero", () => {
    const f = idleFlick();
    throwFlick(f, 200, 150, 1440, createRng(2), 0);
    expect(f.active).toBe(true);
    expect(f.vx).toBeGreaterThan(0);
    expect(Math.abs(f.spinV)).toBeGreaterThan(12);
    let t = 0;
    while (f.active && t < 5) {
      stepFlick(f, 1 / 60, 1440, 540, 70);
      t += 1 / 60;
    }
    expect(f.active).toBe(false);
    expect(t).toBeLessThan(2.5);
    const g = idleFlick();
    throwFlick(g, 1200, 150, 1440, createRng(2), 0);
    expect(g.vx).toBeLessThan(0);
    expect(flickPose(g, -0.3).cam).toBe(-0.3);
  });
});

describe("layout", () => {
  it("desktop: the card lands clear of the Watch row, in the seam; the band is the dark left", () => {
    const s = cardScene(1440, 540, false, JOKER_CARD_DEFAULTS, 540, [{ left: 48, top: 467, right: 305, bottom: 507 }]);
    expect(s.lands[0].l - s.W / 2).toBeGreaterThan(305);
    expect(s.lands[0].r).toBeLessThan(1440 * 0.5);
    expect(s.band.l).toBeGreaterThan(1440 * 0.04);
    expect(s.band.r).toBeCloseTo(1440 * 0.42);
    expect(s.L / 540).toBeGreaterThan(0.1);
    expect(s.L / 540).toBeLessThan(0.2);
  });

  it("phone: the card's world is the picture above the logo; it lands on the logo's top line at the edges", () => {
    const logoTop = 185;
    const s = cardScene(390, 440, true, JOKER_CARD_DEFAULTS, 219, [{ left: 66, top: 365, right: 324, bottom: 405 }], logoTop);
    expect(s.groundY).toBeLessThanOrEqual(logoTop);
    expect(s.groundY).toBeGreaterThan(logoTop - 10);
    // Lands against the left edge, left of where the centred letters begin (~65px).
    expect(s.lands[0].r + s.W / 2).toBeLessThanOrEqual(110);
    expect(s.lands[0].l - s.W / 2).toBeGreaterThanOrEqual(0);
    // The second landing is against the right edge.
    expect(s.lands[1].l).toBeGreaterThan(390 * 0.75);
    expect(s.lands[1].r + s.W / 2).toBeLessThanOrEqual(390);
    // It falls through the left of the picture, never right of its middle (the face).
    expect(s.band.r).toBeLessThan(390 * 0.4);
  });

  it("phone without a logo: the floor is the picture's bottom", () => {
    const s = cardScene(390, 440, true, JOKER_CARD_DEFAULTS, 219, []);
    expect(s.groundY).toBeCloseTo(215);
  });
});
