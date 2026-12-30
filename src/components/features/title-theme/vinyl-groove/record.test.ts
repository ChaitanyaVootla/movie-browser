import { describe, expect, it } from "vitest";
import { angleOf, Deck, onHero, onRecord, viewFor } from "./record";

const INK = { left: 48, top: 255, width: 500, height: 69 };
const PHONE = { left: 65, top: 187, width: 260, height: 36 };

describe("the record", () => {
  it("finds a point of the hero again", () => {
    for (const v of [viewFor(1440, INK, false), viewFor(820, INK, false), viewFor(390, PHONE, true)])
      for (const [x, y] of [[60, 260], [540, 320], [300, 420]]) {
        const p = onHero(v, onRecord(v, x, y));
        expect(p.x).toBeCloseTo(x, 6);
        expect(p.y).toBeCloseTo(y, 6);
      }
  });

  it("holds the whole title between its edge and its label, and ends before his face", () => {
    for (const [width, ink, phone] of [[768, INK, false], [1024, INK, false], [1440, INK, false], [2560, INK, false], [390, PHONE, true]] as const) {
      const v = viewFor(width, ink, phone);
      for (const x of [ink.left, ink.left + ink.width])
        for (const y of [ink.top, ink.top + ink.height]) {
          const q = onRecord(v, x, y);
          expect(Math.hypot(q.x, q.y), `${width}`).toBeLessThan(v.rim - 0.1);
          expect(Math.hypot(q.x, q.y), `${width}`).toBeGreaterThan(v.label + 0.1);
        }
      if (!phone) expect(v.end).toBeLessThan(width - 960 + 0.575 * 960 + v.shift);
    }
  });

  it("turns like a record: away from us and to the right is a growing angle", () => {
    const v = viewFor(1440, INK, false);
    expect(angleOf(onRecord(v, 540, 290))).toBeGreaterThan(angleOf(onRecord(v, 60, 290)));
  });

  it("gives way to the hand only so far, and comes back into its place", () => {
    const d = new Deck(0.3);
    for (let i = 0; i < 60; i++) {
      d.pull(0.2);
      d.step(1 / 60);
      expect(Math.abs(d.turn)).toBeLessThan(0.36);
    }
    expect(d.turn).toBeGreaterThan(0.2);
    let t = 0;
    for (; t < 20 && d.step(1 / 60); t += 1 / 60);
    expect(t).toBeLessThan(7);
    expect([d.turn, d.speed, d.pace]).toEqual([0, 0, 0]);
  });
});
