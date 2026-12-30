import { describe, expect, it } from "vitest";
import type { LogoLedge, Rect } from "../kit";
import { caseOutline, layOut, type HeroScene } from "./layout";
import { BEAST_CASE_DEFAULTS, parseBeastCaseParams } from "./params";

const veil = { left: 200, bottom: 90, lift: 0 };
const box = (left: number, top: number, width: number, height: number): Rect => ({ left, top, width, height });
const right = (r: Rect) => r.left + r.width;
const foot = (r: Rect) => r.top + r.height;
const meets = (a: Rect, b: Rect) => a.left < right(b) && b.left < right(a) && a.top < foot(b) && b.top < foot(a);
/** A title whose letters all have the same height. */
const ledge = (width: number, height: number, ink: Rect, phone = false): LogoLedge => ({ width, height, phone, ink, tops: new Float32Array(200).fill(4) }) as LogoLedge;
/** The heroes as measured on the page: size, title, words, photograph, what is seen of it. */
const HEROES = {
  desk: { l: ledge(1440, 540, box(48, 122, 390, 180)), words: [box(48, 122, 390, 180), box(48, 334, 576, 46), box(48, 423, 314, 32), box(48, 467, 257, 42)], picture: box(480, 0, 960, 540), shown: box(480, 0, 960, 540) },
  laptop: { l: ledge(1024, 461, box(48, 42, 390, 180)), words: [box(48, 42, 390, 180), box(48, 254, 576, 46), box(48, 343, 314, 32), box(48, 387, 257, 42)], picture: box(204, 0, 820, 461), shown: box(204, 0, 820, 461) },
  phone: { l: ledge(390, 467, box(108, 187, 173, 80), true), words: [box(108, 187, 173, 80), box(16, 279, 358, 39), box(38, 353, 314, 32), box(66, 393, 257, 42)], picture: box(0, 0, 390, 219), shown: box(0, 0, 390, 187) },
};
const place = (k: keyof typeof HEROES, size = 1): HeroScene => {
  const h = HEROES[k];
  const s = layOut(h.l, h.picture, h.shown, h.words, veil, size, true);
  if (!s) throw new Error(`${k}: no room for the case`);
  return s;
};

describe("where the case stands", () => {
  it.each(["desk", "laptop", "phone"] as const)("stands clear of the words and inside the hero on a %s", (k) => {
    const s = place(k);
    for (const r of HEROES[k].words) expect(meets(s.body, r)).toBe(false);
    expect(s.body.left).toBeGreaterThanOrEqual(0);
    expect(right(s.body)).toBeLessThanOrEqual(HEROES[k].l.width);
    expect(foot(s.body)).toBeLessThanOrEqual(HEROES[k].l.height);
  });
  it("is big: a quarter to a third of the hero's height on a desk", () => {
    const share = place("desk").body.height / 540;
    expect(share).toBeGreaterThan(0.24);
    expect(share).toBeLessThan(0.36);
  });
  it("leaves most of Newt uncovered", () => {
    const { body, picture } = place("desk");
    expect(right(body)).toBeLessThan((picture?.left ?? 0) + (picture?.width ?? 0) * 0.5);
  });
  it("has road for him to land on where there is space beside it, none on a phone", () => {
    expect(place("desk").road).not.toBeNull();
    expect(place("phone").road).toBeNull();
  });
  it("gives the outline of the case it draws", () => {
    const s = place("desk");
    expect(caseOutline(s.foot, s.unit, s.lens)).toEqual(s.body);
  });
  it("stays away without a photograph or without room", () => {
    const h = HEROES.desk;
    expect(layOut(h.l, null, h.shown, h.words, veil, 1, true)).toBeNull();
    expect(layOut(h.l, h.picture, h.shown, [box(0, 0, 1400, 540)], veil, 1, true)).toBeNull();
  });
  it("steals only from the logo it knows", () => {
    const h = HEROES.desk;
    expect(place("desk").title?.steal).toBe(true);
    expect(layOut(h.l, h.picture, h.shown, h.words, veil, 1, false)?.title?.steal).toBe(false);
  });
});

describe("settings", () => {
  it("falls back and clamps", () => {
    expect(parseBeastCaseParams({})).toEqual(BEAST_CASE_DEFAULTS);
    expect(parseBeastCaseParams({ size: 9, hairs: 5.4 })).toMatchObject({ size: 1.3, hairs: 2000 });
  });
});
