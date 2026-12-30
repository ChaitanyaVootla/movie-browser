import { afterEach, describe, expect, it, vi } from "vitest";
import { clearOf, type Circle } from "./geometry";
import type { LogoLedge } from "./ledge";
import { besideLogo, faceCircles, standClear, withRoom, type ClearOptions } from "./place";

const desk: LogoLedge = { ink: { left: 60, top: 220, width: 460, height: 100 }, tops: null, settled: true, width: 1440, height: 560, phone: false };

describe("besideLogo", () => {
  it("stands right of the wordmark on its baseline, at least a fifth of the hero high", () => {
    const s = besideLogo(desk, { aspect: 0.8 });
    expect(s.mode).toBe("beside");
    expect(s.rect.left).toBeGreaterThan(520);
    expect(s.rect.top + s.rect.height).toBeCloseTo(320);
    expect(s.rect.height / desk.height).toBeGreaterThan(0.2);
  });
  it("goes on the letters when there is no room beside them", () => {
    const tops = new Float32Array(300).fill(10);
    const s = besideLogo({ ...desk, width: 390, height: 600, phone: true, tops, ink: { left: 45, top: 300, width: 300, height: 90 } }, { aspect: 1 });
    expect(s.mode).toBe("on-logo");
    expect(s.floor).toBeCloseTo(310);
    expect(s.rect.left + s.rect.width).toBeLessThanOrEqual(378);
  });
});

describe("standClear", () => {
  const tablet: LogoLedge = { ...desk, width: 1024, tops: new Float32Array(460).fill(0) };
  const o: ClearOptions = { aspect: 1, share: 0.3, gap: 0.1 };
  const usual = besideLogo(tablet, o);
  /** The usual place spans 537..705, 152..320. */
  const at = (x: number, y: number, r: number): Circle => ({ x, y, r });
  const go = (keepOut: Circle[], more: Partial<ClearOptions> = {}, l = tablet) => standClear(l, { ...o, ...more }, keepOut);

  it("is besideLogo when nothing is in the way", () => {
    expect(go([])).toEqual(usual);
    expect(go([at(860, 200, 90)])).toEqual(usual);
    const phone: LogoLedge = { ...desk, width: 390, phone: true };
    expect(standClear(phone, o, [])).toEqual(besideLogo(phone, o));
  });
  it("shrinks on the same baseline before a face", () => {
    const face = at(740, 200, 80);
    const s = go([face], { reach: 0 });
    expect(s?.mode).toBe("beside");
    expect(s?.floor).toBe(320);
    expect(s && s.rect.top + s.rect.height).toBeCloseTo(320);
    expect(s?.rect.height).toBeLessThan(usual.rect.height);
    expect(s?.rect.height).toBeGreaterThanOrEqual(usual.rect.height * 0.55);
    expect(s && s.rect.width / s.rect.height).toBeCloseTo(1);
    expect(s && clearOf(s.rect, [face])).toBe(true);
  });
  it("steps past a small one at full size", () => {
    const s = go([at(530, 170, 20)]);
    expect(s?.rect.height).toBeCloseTo(usual.rect.height);
    expect(s?.rect.left).toBeGreaterThan(usual.rect.left);
  });
  it("stands on the letters, away from the face, when there is no room beside them", () => {
    const face = at(640, 230, 130);
    const s = go([face]);
    expect(s?.mode).toBe("on-logo");
    expect(s && s.rect.top + s.rect.height).toBeCloseTo(220);
    expect(s && s.rect.left + s.rect.width).toBeLessThanOrEqual(520);
    expect(s?.rect.height).toBeLessThanOrEqual(560 * 0.25 + 0.01);
    expect(s && clearOf(s.rect, [face])).toBe(true);
  });
  it("prefers the letters to a dot beside the title", () => {
    const face = at(722, 276, 105);
    expect(go([face], { reach: 0 })?.mode).toBe("on-logo");
    expect(go([face], { reach: 0, onLetters: 0 })?.mode).toBe("beside");
  });
  it("covers no taller letter beside the one it stands on", () => {
    // The first line ends at column 380; the second, 60 px lower, goes on: no room on it before the face.
    const tops = new Float32Array(460).fill(0).fill(60, 380);
    const s = go([at(640, 230, 130)], {}, { ...tablet, tops });
    expect(s?.floor).toBeCloseTo(220);
  });
  it("is not drawn when every place is taken, or too small, or under the navbar", () => {
    expect(go([at(640, 230, 130), at(290, 150, 260)])).toBeNull();
    expect(go([at(640, 230, 130)], { onLetters: 0 })).toBeNull();
    expect(go([at(640, 180, 130)], {}, { ...tablet, ink: { left: 60, top: 120, width: 460, height: 100 } })).toBeNull();
  });
  it("keeps the room it needs round the body clear too", () => {
    const face = at(790, 236, 60);
    expect(go([face])).toEqual(usual);
    const s = go([face], { reach: 0, room: { right: 0.4 } });
    expect(s && clearOf(withRoom(s.rect, { right: 0.4 }), [face])).toBe(true);
    expect(s?.rect.height).toBeLessThan(usual.rect.height);
  });
});

describe("faceCircles", () => {
  afterEach(() => vi.unstubAllGlobals());
  const box = { left: 200, top: 0, width: 800, height: 450 };
  const origin = { left: 0, top: 0, width: 1000, height: 450 } as DOMRect;
  /** A hero whose picture is `naturalWidth` wide (0 = still loading). */
  const section = (naturalWidth: number) => {
    const img = { getBoundingClientRect: () => box, naturalWidth, naturalHeight: (naturalWidth * 9) / 16, style: { objectPosition: "80% 30%" } };
    return { querySelectorAll: () => [img] } as unknown as ParentNode;
  };
  const at = (innerWidth: number, natural = 1280, innerHeight = 720) => {
    vi.stubGlobal("window", { innerWidth, innerHeight });
    vi.stubGlobal("getComputedStyle", () => ({ objectFit: "fill" }));
    return faceCircles(section(natural), origin, [[0.5, 0.2, 0.1]]);
  };
  it("puts a face where the picture shows it, loaded or not", () => {
    for (const natural of [1280, 0]) {
      const [c] = at(1000, natural);
      expect([c.x, c.y]).toEqual([600, 90]);
      expect(c.r).toBeCloseTo(80);
    }
  });
  it("leaves phones and wide windows alone", () => {
    expect(at(767)).toEqual([]);
    expect(at(1280)).toEqual([]);
    expect(at(1440, 1280, 900)).toEqual([]);
    expect(at(1279)).toHaveLength(1);
  });
  it("keeps faces clear in a wide window that is tall for its width, like a large tablet", () => {
    expect(at(1366, 1280, 1024)).toHaveLength(1);
  });
});
