import { describe, expect, it } from "vitest";
import { bookGeometry, inkLimit, placeBook } from "./layout";
import { DIARY_DEFAULTS } from "./params";
import { quillLength, quillRest, stepQuill, vaneWidth, WRITE_ANGLE } from "./quill";

const logo = { left: 48, top: 151, width: 445, height: 180 };
const ink = { left: 48, step: 2, tops: Array.from({ length: 223 }, (_, i) => (48 + i * 2 > 110 && 48 + i * 2 < 250 ? 169 : 151)) };

describe("quillRest", () => {
  it("lies across the book with its plume clear of the logo's letters and under the navbar's links", () => {
    const place = placeBook({ width: 1425, height: 540, phone: false, logo, ink, params: DIARY_DEFAULTS });
    const L = quillLength(place.g.W);
    const p = quillRest(place, logo, ink, L, 54, 1425);
    for (let s = L * 0.1; s <= L; s += 3) {
      const x = p.x + Math.cos(p.a) * s;
      const y = p.y + Math.sin(p.a) * s;
      expect(y + L * 0.065).toBeLessThanOrEqual(inkLimit(x - 2, x + 2, logo, ink) - 3 + 1e-6);
      expect(y - L * 0.13).toBeGreaterThanOrEqual(54 - 6 - 1e-6);
    }
    // The nib is on the book (right page).
    expect(Math.hypot(p.x - place.cx, p.y - place.cy)).toBeLessThan(place.g.W / 2);
    expect(p.lift).toBe(0);
  });
});

describe("stepQuill", () => {
  it("glides to its target smoothly and settles", () => {
    const p = { x: 0, y: 0, a: -0.3, lift: 0 };
    const t = { x: 100, y: 40, a: WRITE_ANGLE, lift: 0 };
    let prev = { ...p };
    let moving = true;
    let n = 0;
    for (; n < 400 && moving; n++) {
      moving = stepQuill(p, t, 1 / 60, false);
      expect(Math.hypot(p.x - prev.x, p.y - prev.y)).toBeLessThan(12);
      prev = { ...p };
    }
    expect(moving).toBe(false);
    expect(Math.hypot(p.x - 100, p.y - 40)).toBeLessThan(0.5);
    expect(p.lift).toBeLessThan(0.02);
  });
  it("keeps up with the ink when the hand holds it", () => {
    const p = { x: 0, y: 0, a: WRITE_ANGLE, lift: 0 };
    stepQuill(p, { x: 10, y: 0, a: WRITE_ANGLE, lift: 0 }, 1 / 60, true);
    expect(p.x).toBeGreaterThan(5);
  });
});

describe("vaneWidth", () => {
  it("is a feather: wide side wider, nothing on the bare shaft, closing at the tip", () => {
    const L = 120;
    expect(vaneWidth(0.2, L).up).toBe(0);
    expect(vaneWidth(0.68, L).up).toBeGreaterThan(vaneWidth(0.68, L).down * 1.8);
    expect(vaneWidth(1, L).up).toBe(0);
    expect(bookGeometry(140).W).toBe(140);
  });
});
